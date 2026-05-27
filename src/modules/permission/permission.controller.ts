import { Permission } from "./permission.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/permissions
 * Returns global system permissions + tenant-specific permissions.
 */
export const getPermissions = asyncHandler(async (req, res) => {
  const filter: Record<string, unknown> = {
    $or: [
      { tenantId: req.tenantId, isDeleted: false },
      { tenantId: null, isDeleted: false },
    ],
  };

  if (req.query.resource) filter.resource = req.query.resource;
  if (req.query.action)   filter.action   = req.query.action;

  const permissions = await Permission.find(filter)
    .sort({ resource: 1, action: 1 })
    .lean();

  res.status(200).json(
    apiResponse({ success: true, message: "Permissions fetched", data: { permissions } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/permissions/:id
 */
export const getPermissionById = asyncHandler(async (req, res) => {
  const permission = await Permission.findOne({
    _id: req.params.id,
    $or: [
      { tenantId: req.tenantId, isDeleted: false },
      { tenantId: null, isDeleted: false },
    ],
  }).lean();

  if (!permission) throw new AppError("Permission not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Permission fetched", data: { permission } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/permissions
 */
export const createPermission = asyncHandler(async (req, res) => {
  const { name, description, resource, action } = req.body;

  const permission = await Permission.create({
    tenantId: req.tenantId,
    name,
    description,
    resource,
    action,
    isSystem: false,
  });

  res.status(201).json(
    apiResponse({ success: true, message: "Permission created", data: { permission } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/permissions/:id
 * System permissions cannot be modified.
 */
export const updatePermission = asyncHandler(async (req, res) => {
  const { name, description, resource, action } = req.body;

  const permission = await Permission.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isSystem: false, isDeleted: false },
    { $set: { name, description, resource, action } },
    { new: true, runValidators: true },
  );

  if (!permission) throw new AppError("Permission not found or is a system permission", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Permission updated", data: { permission } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/permissions/:id
 * System permissions cannot be deleted.
 */
export const deletePermission = asyncHandler(async (req, res) => {
  const permission = await Permission.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isSystem: false, isDeleted: false },
    { $set: { isDeleted: true } },
    { new: true },
  );

  if (!permission) throw new AppError("Permission not found or cannot be deleted", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Permission deleted" }),
  );
});
