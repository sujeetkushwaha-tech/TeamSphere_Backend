import { Request, Response } from "express";
import { Role } from "./role.model";
import { Permission } from "../permission/permission.model";

/**
 * Role Controller
 * Manages roles scoped to the current tenant.
 * System roles (isSystem = true) are read-only — tenants cannot modify them.
 */

/**
 * GET /api/roles
 * List all roles for the current tenant (includes global system roles).
 */
export const getRoles = async (req: Request, res: Response): Promise<void> => {
  try {
    // Return both tenant-specific roles AND global system roles (tenantId = null)
    const roles = await Role.find({
      $or: [
        { tenantId: req.tenantId, isDeleted: false },
        { tenantId: null, isSystem: true },
      ],
    })
      .populate("permissions", "name resource action")
      .sort({ isSystem: -1, createdAt: 1 })
      .lean();

    res.status(200).json({ roles });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/roles/:id
 * Get a single role by ID within this tenant.
 */
export const getRoleById = async (req: Request, res: Response): Promise<void> => {
  try {
    const role = await Role.findOne({
      _id: req.params.id,
      $or: [
        { tenantId: req.tenantId, isDeleted: false },
        { tenantId: null, isSystem: true },
      ],
    })
      .populate("permissions", "name resource action description")
      .lean();

    if (!role) {
      res.status(404).json({ message: "Role not found" });
      return;
    }

    res.status(200).json({ role });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/roles
 * Create a custom role for the current tenant.
 */
export const createRole = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, permissions } = req.body;

    // Verify all provided permissions exist and belong to this tenant or are global
    if (permissions?.length) {
      const validPermissions = await Permission.find({
        _id: { $in: permissions },
        $or: [
          { tenantId: req.tenantId },
          { tenantId: null },
        ],
        isDeleted: false,
      }).lean();

      if (validPermissions.length !== permissions.length) {
        res.status(400).json({ message: "One or more permissions are invalid for this tenant" });
        return;
      }
    }

    const role = await Role.create({
      tenantId: req.tenantId,
      name,
      description,
      permissions: permissions || [],
      isSystem: false,
    });

    res.status(201).json({ message: "Role created", role });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/roles/:id
 * Update a custom tenant role. System roles cannot be updated.
 */
export const updateRole = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, description, permissions } = req.body;

    // Block modification of system roles
    const existing = await Role.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
      isDeleted: false,
    });

    if (!existing) {
      res.status(404).json({ message: "Role not found or is a system role (cannot be modified)" });
      return;
    }

    // Validate permissions if provided
    if (permissions?.length) {
      const validPermissions = await Permission.find({
        _id: { $in: permissions },
        $or: [
          { tenantId: req.tenantId },
          { tenantId: null },
        ],
        isDeleted: false,
      }).lean();

      if (validPermissions.length !== permissions.length) {
        res.status(400).json({ message: "One or more permissions are invalid for this tenant" });
        return;
      }
    }

    const updated = await Role.findByIdAndUpdate(
      req.params.id,
      { $set: { name, description, permissions } },
      { new: true, runValidators: true }
    ).populate("permissions", "name resource action");

    res.status(200).json({ message: "Role updated", role: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/roles/:id
 * Soft-delete a custom tenant role. System roles cannot be deleted.
 */
export const deleteRole = async (req: Request, res: Response): Promise<void> => {
  try {
    const role = await Role.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,  // only tenant roles, not system
        isSystem: false,
        isDeleted: false,
      },
      { $set: { isDeleted: true } },
      { new: true }
    );

    if (!role) {
      res.status(404).json({ message: "Role not found or cannot be deleted (system role)" });
      return;
    }

    res.status(200).json({ message: "Role deleted" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};