import { Role } from "./role.model";
import { Permission } from "../permission/permission.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/roles
 * Returns tenant-specific roles AND global system roles.
 */
export const getRoles = asyncHandler(async (req, res) => {
  const roles = await Role.find({
    $or: [
      { tenantId: req.tenantId, isDeleted: false },
      { tenantId: null, isSystem: true },
    ],
  })
    .populate("permissions", "name resource action")
    .sort({ isSystem: -1, createdAt: 1 })
    .lean();

  res.status(200).json(
    apiResponse({ success: true, message: "Roles fetched", data: { roles } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/roles/:id
 */
export const getRoleById = asyncHandler(async (req, res) => {
  const role = await Role.findOne({
    _id: req.params.id,
    $or: [
      { tenantId: req.tenantId, isDeleted: false },
      { tenantId: null, isSystem: true },
    ],
  })
    .populate("permissions", "name resource action description")
    .lean();

  if (!role) throw new AppError("Role not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Role fetched", data: { role } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/roles
 * Create a custom role for this tenant.
 */
export const createRole = asyncHandler(async (req, res) => {
  const { name, description, permissions } = req.body;

  if (permissions?.length) {
    const validPermissions = await Permission.find({
      _id: { $in: permissions },
      $or: [{ tenantId: req.tenantId }, { tenantId: null }],
      isDeleted: false,
    }).lean();

    if (validPermissions.length !== permissions.length)
      throw new AppError("One or more permissions are invalid for this tenant", 400);
  }

  const role = await Role.create({
    tenantId: req.tenantId,
    name,
    description,
    permissions: permissions || [],
    isSystem: false,
  });

  res.status(201).json(
    apiResponse({ success: true, message: "Role created", data: { role } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/roles/:id
 * System roles cannot be modified.
 */
export const updateRole = asyncHandler(async (req, res) => {
  const { name, description, permissions } = req.body;

  const existing = await Role.findOne({
    _id: req.params.id, tenantId: req.tenantId, isDeleted: false,
  });
  if (!existing) throw new AppError("Role not found or is a system role (cannot be modified)", 404);

  if (permissions?.length) {
    const validPermissions = await Permission.find({
      _id: { $in: permissions },
      $or: [{ tenantId: req.tenantId }, { tenantId: null }],
      isDeleted: false,
    }).lean();

    if (validPermissions.length !== permissions.length)
      throw new AppError("One or more permissions are invalid for this tenant", 400);
  }

  const updated = await Role.findByIdAndUpdate(
    req.params.id,
    { $set: { name, description, permissions } },
    { new: true, runValidators: true },
  ).populate("permissions", "name resource action");

  res.status(200).json(
    apiResponse({ success: true, message: "Role updated", data: { role: updated } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/roles/:id
 * System roles cannot be deleted.
 */
export const deleteRole = asyncHandler(async (req, res) => {
  const role = await Role.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isSystem: false, isDeleted: false },
    { $set: { isDeleted: true } },
    { new: true },
  );

  if (!role) throw new AppError("Role not found or cannot be deleted (system role)", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Role deleted" }),
  );
});
