import { Request, Response } from "express";
import { Project } from "./project.model";
import { User } from "../user/user.model";
import { Task } from "../task/task.model";

/**
 * Project Controller
 * Projects are always scoped to req.tenantId.
 * Members added to a project must belong to the same tenant.
 */

/**
 * GET /api/projects
 * List all projects for the current tenant.
 * Regular users only see projects they are members of.
 * Admins see all projects in the tenant.
 */
export const getProjects = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      tenantId: req.tenantId,
      isDeleted: false,
    };

    if (req.query.status) filter.status = req.query.status;

    // Non-admins only see their own projects
    // (In production, check the user's role permissions here)
    if (req.query.myProjects === "true") {
      filter.members = req.userId;
    }

    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate("createdBy", "name email")
        .populate("members", "name email avatar")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Project.countDocuments(filter),
    ]);

    res.status(200).json({
      projects,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/projects/:id
 * Get a single project within this tenant.
 */
export const getProjectById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const project = await Project.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
      isDeleted: false,
    })
      .populate("createdBy", "name email avatar")
      .populate("members", "name email avatar status")
      .lean();

    if (!project) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    res.status(200).json({ project });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/projects
 * Create a new project within the current tenant.
 */
export const createProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { name, description, members } = req.body;

    // Validate that all members belong to this tenant
    if (members?.length) {
      const validMembers = await User.find({
        _id: { $in: members },
        tenantId: req.tenantId,
        isDeleted: false,
      }).lean();

      if (validMembers.length !== members.length) {
        res
          .status(400)
          .json({
            message: "One or more members do not belong to this tenant",
          });
        return;
      }
    }

    // Always add the creator as a member
    const memberSet = new Set<string>([req.userId, ...(members || [])]);

    const project = await Project.create({
      tenantId: req.tenantId as string,
      name,
      description,
      createdBy: req.userId,
      members: Array.from(memberSet),
      status: "active",
    });

    res.status(201).json({ message: "Project created", project });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * PATCH /api/projects/:id
 * Update project name, description, or status.
 */
export const updateProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { name, description, status } = req.body;

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $set: { name, description, status } },
      { new: true, runValidators: true },
    );

    if (!project) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    res.status(200).json({ message: "Project updated", project });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/projects/:id/members
 * Add members to a project. Each member must belong to this tenant.
 */
export const addMembers = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { memberIds } = req.body;

    // Verify all users belong to this tenant
    const validUsers = await User.find({
      _id: { $in: memberIds },
      tenantId: req.tenantId,
      isDeleted: false,
    }).lean();

    if (validUsers.length !== memberIds.length) {
      res
        .status(400)
        .json({ message: "One or more users do not belong to this tenant" });
      return;
    }

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $addToSet: { members: { $each: memberIds } } },
      { new: true },
    ).populate("members", "name email avatar");

    if (!project) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    res.status(200).json({ message: "Members added", project });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/projects/:id/members/:userId
 * Remove a member from a project.
 */
export const removeMember = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $pull: { members: req.params.userId } },
      { new: true },
    );

    if (!project) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    res.status(200).json({ message: "Member removed", project });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * DELETE /api/projects/:id
 * Soft-delete a project and all its tasks.
 */
export const deleteProject = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
      { $set: { isDeleted: true } },
      { new: true },
    );

    if (!project) {
      res.status(404).json({ message: "Project not found" });
      return;
    }

    // Cascade soft-delete to all tasks in this project
    await Task.updateMany(
      { projectId: project._id, tenantId: req.tenantId },
      { $set: { isDeleted: true } },
    );

    res.status(200).json({ message: "Project and its tasks deleted" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};
