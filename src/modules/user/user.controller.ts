import bcrypt from "bcryptjs";

import { User } from "./user.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";
import logger from "../../common/logger/logger";

const VALID_ROLES = ["admin", "manager", "employee"] as const;

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/users
 * All users scoped to the current tenant.
 */
export const getUsers = asyncHandler(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const skip  = (page - 1) * limit;

  const filter: Record<string, unknown> = { tenantId: req.tenantId, isDeleted: false };

  if (req.query.status) filter.status = req.query.status;
  if (req.query.role)   filter.role   = req.query.role;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Users fetched",
      data: { users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/users/:id
 */
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id, tenantId: req.tenantId, isDeleted: false,
  })
    .select("-password")
    .lean();

  if (!user) throw new AppError("User not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "User fetched", data: { user } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/users/invite
 * Admin only. Creates user with status "invited".
 */
export const inviteUser = asyncHandler(async (req, res) => {
  const { name, email, role, password } = req.body;

  if (!VALID_ROLES.includes(role)) {
    throw new AppError(`Invalid role. Must be one of: ${VALID_ROLES.join(", ")}`, 400);
  }

  if (!name?.trim()) throw new AppError("Name is required", 400);
  if (!email?.trim()) throw new AppError("Email is required", 400);

  const existing = await User.findOne({ tenantId: req.tenantId, email, isDeleted: false });
  if (existing) throw new AppError("User with this email already exists in this tenant", 409);

  const rawPassword = password?.trim()
    ? password
    : Math.random().toString(36).slice(-10) + Math.random().toString(36).slice(-4).toUpperCase() + "!1";

  const hashedPassword = await bcrypt.hash(rawPassword, 12);
  const status = password?.trim() ? "active" : "invited";

  const user = await User.create({
    tenantId: req.tenantId,
    name,
    email,
    password: hashedPassword,
    role,
    status,
  });

  logger.info(`User invited: ${email} | role: ${role} | tenant: ${req.tenantId}`);

  res.status(201).json(
    apiResponse({
      success: true,
      message: "User invited successfully",
      data: { user: { id: user._id, name: user.name, email: user.email, status: user.status } },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/users/:id
 * Admin only. Updates name, role, status, or avatar.
 */
export const updateUser = asyncHandler(async (req, res) => {
  const { name, role, status, avatar } = req.body;

  if (role && !VALID_ROLES.includes(role)) {
    throw new AppError(`Invalid role. Must be one of: ${VALID_ROLES.join(", ")}`, 400);
  }

  const updateData: Record<string, unknown> = {};
  if (name   !== undefined) updateData.name   = name;
  if (role   !== undefined) updateData.role   = role;
  if (status !== undefined) updateData.status = status;
  if (avatar !== undefined) updateData.avatar = avatar;

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $set: updateData },
    { new: true, runValidators: true },
  ).select("-password");

  if (!user) throw new AppError("User not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "User updated", data: { user } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/users/me/password
 * Current user changes their own password.
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const query: Record<string, unknown> = { _id: req.userId, isDeleted: false };
  if (req.role !== "super-admin") query.tenantId = req.tenantId;

  const user = await User.findOne(query as any);
  if (!user) throw new AppError("User not found", 404);

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) throw new AppError("Current password is incorrect", 400);

  user.password = await bcrypt.hash(newPassword, 12);
  user.status   = "active";
  await user.save();

  res.status(200).json(
    apiResponse({ success: true, message: "Password updated successfully" }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/users/:id
 * Admin only. Soft-delete. Cannot delete own account.
 */
export const deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.userId) throw new AppError("You cannot delete your own account", 400);

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $set: { isDeleted: true, status: "inactive" } },
    { new: true },
  );

  if (!user) throw new AppError("User not found", 404);

  logger.info(`User soft-deleted: ${user.email} | tenant: ${req.tenantId}`);

  res.status(200).json(
    apiResponse({ success: true, message: "User removed from tenant" }),
  );
});
