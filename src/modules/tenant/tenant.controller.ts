import { Request, Response } from "express";
import { Tenant } from "./tenant.model";

/**
 * Tenant Controller
 * All routes here are super-admin only.
 * Tenants are never physically deleted — only soft-deleted.
 */

/**
 * GET /api/tenants
 * List all tenants with pagination.
 */
export const getAllTenants = async (req: Request, res: Response): Promise<void> => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip  = (page - 1) * limit;

    const filter: Record<string, unknown> = { isDeleted: false };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.plan)   filter.plan   = req.query.plan;

    const [tenants, total] = await Promise.all([
      Tenant.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Tenant.countDocuments(filter),
    ]);

    res.status(200).json({
      tenants,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/tenants/:id
 * Get a single tenant by ID.
 */
export const getTenantById = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenant = await Tenant.findOne({
      _id: req.params.id,
      isDeleted: false,
    }).lean();

    if (!tenant) {
      res.status(404).json({ message: "Tenant not found" });
      return;
    }

    res.status(200).json({ tenant });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/tenants
 * Create a new tenant (super-admin provisions manually).
 */
export const createTenant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, slug, email, plan, status } = req.body;

    const existing = await Tenant.findOne({ slug, isDeleted: false });
    if (existing) {
      res.status(409).json({ message: "Slug already in use" });
      return;
    }

    const tenant = await Tenant.create({ name, slug, email, plan, status });
    res.status(201).json({ message: "Tenant created", tenant });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/tenants/:id
 * Update tenant details (name, plan, status).
 */
export const updateTenant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, plan, status } = req.body;

    const tenant = await Tenant.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { $set: { name, email, plan, status } },
      { new: true, runValidators: true }
    );

    if (!tenant) {
      res.status(404).json({ message: "Tenant not found" });
      return;
    }

    res.status(200).json({ message: "Tenant updated", tenant });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/tenants/:id
 * Soft-delete a tenant. Never physically deletes.
 */
export const deleteTenant = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenant = await Tenant.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { $set: { isDeleted: true, status: "inactive" } },
      { new: true }
    );

    if (!tenant) {
      res.status(404).json({ message: "Tenant not found" });
      return;
    }

    res.status(200).json({ message: "Tenant deleted" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};