import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { User } from "./user.model";

/**
 * User Controller
 * All queries are automatically scoped to req.tenantId (set by tenantGuard).
 * Users can never read or modify users from another tenant.
 */

/**
 * GET /api/users
 * List all users in the current tenant.
 */
export const getUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip  = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      tenantId: req.tenantId,
      isDeleted: false,
    };

    if (req.query.status) filter.status = req.query.status;
    if (req.query.role) filter.role = req.query.role;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    res.status(200).json({
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/users/:id
 * Get a single user within the current tenant.
 */
export const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
      isDeleted: false,
    })
      .select("-password")
      .lean();

    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json({ user });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/users/invite
 * Invite a new user to the current tenant.
 * Sets status to "invited" until they set their password.
 */
export const inviteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, role } = req.body;

    // Validate role is one of the allowed enum values
    const validRoles = ["admin", "manager", "employee"];
    if (!validRoles.includes(role)) {
      res.status(400).json({ message: "Invalid role. Must be one of: admin, manager, employee" });
      return;
    }

    // Check email uniqueness within this tenant
    const existing = await User.findOne({
      tenantId: req.tenantId,
      email,
      isDeleted: false,
    });
    if (existing) {
      res.status(409).json({ message: "User with this email already exists in this tenant" });
      return;
    }

    // Temporary password — user should change on first login
    const tempPassword = await bcrypt.hash(Math.random().toString(36).slice(-10), 12);

    const user = await User.create({
      tenantId: req.tenantId,
      name,
      email,
      password: tempPassword,
      role,
      status: "invited",
    });

    // In production: send invitation email here via your email service

    res.status(201).json({
      message: "User invited successfully",
      user: { id: user._id, name: user.name, email: user.email, status: user.status },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/users/:id
 * Update a user's name, role, or status within the current tenant.
 */
export const updateUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, role, status, avatar } = req.body;

    // Validate role if provided
    if (role) {
      const validRoles = ["admin", "manager", "employee"];
      if (!validRoles.includes(role)) {
        res.status(400).json({ message: "Invalid role. Must be one of: admin, manager, employee" });
        return;
      }
    }

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (role !== undefined) updateData.role = role;
    if (status !== undefined) updateData.status = status;
    if (avatar !== undefined) updateData.avatar = avatar;

    const user = await User.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $set: updateData },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json({ message: "User updated", user });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/users/me/password
 * Allows the current user to change their own password.
 */
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    const query: Record<string, unknown> = {
      _id: req.userId,
      isDeleted: false,
    };
    
    // Only scope by tenant for non-super-admin users
    if (req.role !== "super-admin") {
      query.tenantId = req.tenantId;
    }

    const user = await User.findOne(query as any);

    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      res.status(400).json({ message: "Current password is incorrect" });
      return;
    }

    user.password = await bcrypt.hash(newPassword, 12);
    user.status   = "active";
    await user.save();

    res.status(200).json({ message: "Password updated successfully" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/users/:id
 * Soft-delete a user within the current tenant.
 * Cannot delete yourself.
 */
export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.params.id === req.userId) {
      res.status(400).json({ message: "You cannot delete your own account" });
      return;
    }

    const user = await User.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $set: { isDeleted: true, status: "inactive" } },
      { new: true }
    );

    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json({ message: "User removed from tenant" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};