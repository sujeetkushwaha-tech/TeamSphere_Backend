import { Request, Response } from "express";
import { Permission } from "./permission.model";

/**
 * Permission Controller
 * Manages permissions scoped to the current tenant.
 * Global/system permissions (tenantId = null) are read-only for tenants.
 */

/**
 * GET /api/permissions
 * List all permissions available to this tenant:
 * — global system permissions (tenantId = null)
 * — tenant-specific custom permissions
 */
export const getPermissions = async (req: Request, res: Response): Promise<void> => {
  try {
    const filter: Record<string, unknown> = {
      $or: [
        { tenantId: req.tenantId, isDeleted: false },
        { tenantId: null, isDeleted: false },
      ],
    };

    // Optional filters
    if (req.query.resource) filter.resource = req.query.resource;
    if (req.query.action)   filter.action   = req.query.action;

    const permissions = await Permission.find(filter)
      .sort({ resource: 1, action: 1 })
      .lean();

    res.status(200).json({ permissions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/permissions/:id
 * Get a single permission by ID.
 */
export const getPermissionById = async (req: Request, res: Response): Promise<void> => {
  try {
    const permission = await Permission.findOne({
      _id: req.params.id,
      $or: [
        { tenantId: req.tenantId, isDeleted: false },
        { tenantId: null, isDeleted: false },
      ],
    }).lean();

    if (!permission) {
      res.status(404).json({ message: "Permission not found" });
      return;
    }

    res.status(200).json({ permission });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/permissions
 * Create a custom permission for this tenant.
 */
export const createPermission = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, resource, action } = req.body;

    const permission = await Permission.create({
      tenantId: req.tenantId,
      name,
      description,
      resource,
      action,
      isSystem: false,
    });

    res.status(201).json({ message: "Permission created", permission });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/permissions/:id
 * Update a custom tenant permission. System permissions cannot be modified.
 */
export const updatePermission = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, resource, action } = req.body;

    const permission = await Permission.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,   // only tenant-owned, not global
        isSystem: false,
        isDeleted: false,
      },
      { $set: { name, description, resource, action } },
      { new: true, runValidators: true }
    );

    if (!permission) {
      res.status(404).json({ message: "Permission not found or is a system permission" });
      return;
    }

    res.status(200).json({ message: "Permission updated", permission });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/permissions/:id
 * Soft-delete a custom tenant permission. System permissions cannot be deleted.
 */
export const deletePermission = async (req: Request, res: Response): Promise<void> => {
  try {
    const permission = await Permission.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,
        isSystem: false,
        isDeleted: false,
      },
      { $set: { isDeleted: true } },
      { new: true }
    );

    if (!permission) {
      res.status(404).json({ message: "Permission not found or cannot be deleted" });
      return;
    }

    res.status(200).json({ message: "Permission deleted" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};