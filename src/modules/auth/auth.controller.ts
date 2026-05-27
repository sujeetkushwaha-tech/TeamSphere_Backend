import crypto from "crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { User } from "../user/user.model";
import { Tenant } from "../tenant/tenant.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";
import { generateAccessToken, generateRefreshToken, verifyToken } from "../../common/utils/jwt";
import logger from "../../common/logger/logger";

const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/register
 * Creates Tenant + Admin user. Returns access + refresh tokens.
 */
export const registerTenant = asyncHandler(async (req, res) => {
  const { tenantName, slug, tenantEmail, adminName, adminEmail, adminPassword } = req.body;

  const existing = await Tenant.findOne({ slug, isDeleted: false });
  if (existing) throw new AppError("Tenant slug already in use", 409);

  const tenant = await Tenant.create({
    name: tenantName, slug, email: tenantEmail, plan: "free", status: "active",
  });

  const hashed = await bcrypt.hash(adminPassword, 12);

  const user = await User.create({
    tenantId: tenant._id,
    name: adminName,
    email: adminEmail,
    password: hashed,
    role: "admin",
    status: "active",
  });

  const accessToken  = generateAccessToken({ userId: String(user._id), tenantId: String(tenant._id), role: user.role });
  const refreshToken = generateRefreshToken({ userId: String(user._id) });

  user.refreshToken = hashToken(refreshToken);
  user.lastLoginAt  = new Date();
  await user.save();

  logger.info(`New tenant registered: ${tenant.slug} | admin: ${adminEmail}`);

  res.status(201).json(
    apiResponse({
      success: true,
      message: "Tenant registered successfully",
      data: {
        accessToken,
        refreshToken,
        tenant: { id: tenant._id, name: tenant.name, slug: tenant.slug },
        user:   { id: user._id, name: user.name, email: user.email, role: user.role },
      },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/login
 * Validates credentials and issues JWT tokens directly.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const tenantId = req.headers["x-tenant-id"] as string | undefined;

  let user: any;
  let tenant: any = null;

  // ── Super admin login ────────────────────────────────────────────────────────
  if (!tenantId) {
    const superAdmin = await User.findOne({ email, role: "super-admin", isDeleted: false });
    if (!superAdmin) throw new AppError("X-Tenant-ID header is required for tenant users", 400);

    const isMatch = await bcrypt.compare(password, superAdmin.password);
    if (!isMatch) throw new AppError("Invalid credentials", 401);

    user = superAdmin;
  } else {
    // ── Tenant user login ──────────────────────────────────────────────────────
    if (!mongoose.isValidObjectId(tenantId)) throw new AppError("Invalid X-Tenant-ID", 400);

    const foundTenant = await Tenant.findOne({ _id: tenantId, status: "active", isDeleted: false });
    if (!foundTenant) throw new AppError("Tenant not found or inactive", 404);

    const foundUser = await User.findOne({ tenantId: foundTenant._id, email, isDeleted: false });
    if (!foundUser || foundUser.status === "inactive") throw new AppError("Invalid credentials or inactive account", 401);

    const isMatch = await bcrypt.compare(password, foundUser.password);
    if (!isMatch) throw new AppError("Invalid credentials", 401);

    user   = foundUser;
    tenant = foundTenant;
  }

  // ── Issue tokens ─────────────────────────────────────────────────────────────
  const accessToken  = generateAccessToken({
    userId:   String(user._id),
    tenantId: tenant ? String(tenant._id) : null,
    role:     user.role,
  });
  const refreshToken = generateRefreshToken({ userId: String(user._id) });

  user.refreshToken = hashToken(refreshToken);
  user.lastLoginAt  = new Date();
  await user.save();

  logger.info(`Login success: ${email}`);

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Login successful",
      data: {
        accessToken,
        refreshToken,
        user:   { id: user._id, name: user.name, email: user.email, role: user.role },
        tenant: tenant ? { id: tenant._id, name: tenant.name, slug: tenant.slug } : null,
      },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/refresh
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) throw new AppError("Refresh token is required", 400);

  let payload: { userId: string };
  try {
    payload = verifyToken(token, process.env.JWT_REFRESH_SECRET!) as { userId: string };
  } catch {
    throw new AppError("Invalid or expired refresh token", 401);
  }

  const user = await User.findOne({
    _id: payload.userId,
    refreshToken: hashToken(token),
    isDeleted: false,
  });
  if (!user) throw new AppError("Refresh token revoked or user not found", 401);

  const newAccessToken  = generateAccessToken({ userId: String(user._id), tenantId: user.tenantId ? String(user.tenantId) : null, role: user.role });
  const newRefreshToken = generateRefreshToken({ userId: String(user._id) });

  user.refreshToken = hashToken(newRefreshToken);
  await user.save();

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Token refreshed",
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findOne({ _id: req.userId, isDeleted: false })
    .select("-password -refreshToken")
    .populate("tenantId", "name slug plan status")
    .lean();

  if (!user) throw new AppError("User not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "User fetched", data: { user } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/auth/logout
 */
export const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.userId, { $set: { refreshToken: null } });

  logger.info(`Logout: userId=${req.userId}`);

  res.status(200).json(
    apiResponse({ success: true, message: "Logged out successfully" }),
  );
});
