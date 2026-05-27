import bcrypt from "bcryptjs";

import { Tenant } from "./tenant.model";
import { User } from "../user/user.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";
import logger from "../../common/logger/logger";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/tenants
 * Super-admin: list all tenants with pagination.
 */
export const getAllTenants = asyncHandler(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const skip  = (page - 1) * limit;

  const filter: Record<string, unknown> = { isDeleted: false };
  if (req.query.status) filter.status = req.query.status;

  const [tenants, total] = await Promise.all([
    Tenant.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Tenant.countDocuments(filter),
  ]);

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Tenants fetched",
      data: { tenants, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/tenants/:id
 */
export const getTenantById = asyncHandler(async (req, res) => {
  const tenant = await Tenant.findOne({ _id: req.params.id, isDeleted: false }).lean();
  if (!tenant) throw new AppError("Tenant not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Tenant fetched", data: { tenant } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/tenants
 * Super-admin manual provisioning — creates tenant + initial admin user.
 */
export const createTenant = asyncHandler(async (req, res) => {
  const { name, status, adminName, adminEmail, adminPassword } = req.body;

  if (!name || !adminName || !adminEmail || !adminPassword) {
    throw new AppError("name, adminName, adminEmail, and adminPassword are required", 400);
  }

  const tenant = await Tenant.create({ name, email: adminEmail, status });

  const hashed = await bcrypt.hash(adminPassword, 12);

  let admin;
  try {
    admin = await User.create({
      tenantId: tenant._id,
      name:     adminName,
      email:    adminEmail,
      password: hashed,
      role:     "admin",
      status:   "active",
    });
  } catch (err) {
    await Tenant.findByIdAndDelete(tenant._id);
    throw err;
  }

  logger.info(`Tenant provisioned by super-admin: ${name} | admin: ${adminEmail}`);

  res.status(201).json(
    apiResponse({
      success: true,
      message: "Tenant provisioned",
      data: {
        tenant,
        admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
      },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/tenants/:id
 */
export const updateTenant = asyncHandler(async (req, res) => {
  const { name, status } = req.body;

  const tenant = await Tenant.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { $set: { name, status } },
    { new: true, runValidators: true },
  );

  if (!tenant) throw new AppError("Tenant not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Tenant updated", data: { tenant } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/tenants/:id
 * Soft-delete only — tenants are never physically deleted.
 */
export const deleteTenant = asyncHandler(async (req, res) => {
  const tenant = await Tenant.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { $set: { isDeleted: true, status: "inactive" } },
    { new: true },
  );

  if (!tenant) throw new AppError("Tenant not found", 404);

  logger.info(`Tenant soft-deleted: ${tenant.name}`);

  res.status(200).json(
    apiResponse({ success: true, message: "Tenant deleted" }),
  );
});
