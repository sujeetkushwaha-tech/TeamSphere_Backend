import { Request, Response } from "express";
import { Task } from "./task.model";
import { Project } from "../project/project.model";
import { User } from "../user/user.model";
import { ActivityLog } from "../activity/activity.model";

/**
 * Task Controller
 * Assignment rules:
 *  - Only Admin/Manager can create, update all fields, delete tasks
 *  - Employee can ONLY update status and add/delete their own comments
 * Tasks are scoped to BOTH tenantId AND projectId.
 */

export const getTasks = async (req: Request, res: Response): Promise<void> => {
  try {
    const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
    const skip  = (page - 1) * limit;

    const project = await Project.findOne({
      _id: req.params.projectId,
      tenantId: req.tenantId,
      isDeleted: false,
    }).lean();
    if (!project) { res.status(404).json({ message: "Project not found" }); return; }

    const filter: Record<string, unknown> = {
      tenantId:  req.tenantId,
      projectId: req.params.projectId,
      isDeleted: false,
    };

    if (req.query.status)     filter.status     = req.query.status;
    if (req.query.priority)   filter.priority   = req.query.priority;
    if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
    if (req.query.mine === "true") filter.assignedTo = req.userId;

    // Overdue filter
    if (req.query.overdue === "true") {
      filter.dueDate = { $lt: new Date(), $ne: null };
      filter.status  = { $ne: "done" };
    }

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate("assignedTo", "name email avatar")
        .populate("createdBy", "name email")
        .populate("comments.createdBy", "name avatar")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean({ virtuals: true }),
      Task.countDocuments(filter),
    ]);

    res.status(200).json({
      tasks,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

export const getTaskById = async (req: Request, res: Response): Promise<void> => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      projectId: req.params.projectId,
      tenantId:  req.tenantId,
      isDeleted: false,
    })
      .populate("assignedTo", "name email avatar")
      .populate("createdBy",  "name email avatar")
      .populate("comments.createdBy", "name avatar")
      .lean({ virtuals: true });

    if (!task) { res.status(404).json({ message: "Task not found" }); return; }
    res.status(200).json({ task });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

// Admin/Manager only
export const createTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, description, assignedTo, priority, status, dueDate } = req.body;

    const project = await Project.findOne({
      _id: req.params.projectId,
      tenantId: req.tenantId,
      isDeleted: false,
    }).lean();
    if (!project) { res.status(404).json({ message: "Project not found" }); return; }

    if (assignedTo) {
      const assignee = await User.findOne({
        _id: assignedTo, tenantId: req.tenantId, isDeleted: false,
      }).lean();
      if (!assignee) {
        res.status(400).json({ message: "Assignee does not belong to this tenant" });
        return;
      }
    }

    const task = await Task.create({
      tenantId:  req.tenantId as string,
      projectId: req.params.projectId as string,
      title, description,
      assignedTo: assignedTo || null,
      priority:   priority   || "medium",
      status:     status     || "todo",
      dueDate:    dueDate    || null,
      createdBy:  req.userId,
    });

    await ActivityLog.create({
      tenantId: req.tenantId as string, userId: req.userId,
      action: "task.create", resource: "task", resourceId: task._id,
      meta: { title, projectId: req.params.projectId },
    });

    res.status(201).json({ message: "Task created", task });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

/**
 * PATCH /api/projects/:projectId/tasks/:id
 * Admin/Manager: can update all fields
 * Employee: can ONLY update status
 */
export const updateTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const isEmployee = req.role === "employee";

    let updateData: Record<string, unknown>;

    if (isEmployee) {
      // Employees can ONLY change status
      if (!req.body.status) {
        res.status(400).json({ message: "Employees can only update task status" });
        return;
      }
      updateData = { status: req.body.status };
    } else {
      // Admin/Manager can update all fields
      const { title, description, assignedTo, priority, status, dueDate } = req.body;

      if (assignedTo) {
        const assignee = await User.findOne({
          _id: assignedTo, tenantId: req.tenantId, isDeleted: false,
        }).lean();
        if (!assignee) {
          res.status(400).json({ message: "Assignee does not belong to this tenant" });
          return;
        }
      }
      updateData = { title, description, assignedTo, priority, status, dueDate };
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
      { $set: updateData },
      { new: true, runValidators: true }
    )
      .populate("assignedTo", "name email avatar")
      .populate("createdBy",  "name email");

    if (!task) { res.status(404).json({ message: "Task not found" }); return; }

    await ActivityLog.create({
      tenantId: req.tenantId as string, userId: req.userId,
      action: "task.update", resource: "task", resourceId: task._id,
      meta: updateData,
    });

    res.status(200).json({ message: "Task updated", task });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

// Admin/Manager only
export const deleteTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
      { $set: { isDeleted: true } },
      { new: true }
    );
    if (!task) { res.status(404).json({ message: "Task not found" }); return; }

    await ActivityLog.create({
      tenantId: req.tenantId as string, userId: req.userId,
      action: "task.delete", resource: "task", resourceId: task._id, meta: {},
    });

    res.status(200).json({ message: "Task deleted" });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

// ─── Comments (all roles) ─────────────────────────────────────────────────────

export const addComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { content } = req.body;
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
      { $push: { comments: { content, createdBy: req.userId } } },
      { new: true }
    ).populate("comments.createdBy", "name avatar");

    if (!task) { res.status(404).json({ message: "Task not found" }); return; }

    const newComment = task.comments[task.comments.length - 1];
    res.status(201).json({ message: "Comment added", comment: newComment });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};

export const deleteComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const task = await Task.findOneAndUpdate(
      {
        _id: req.params.id,
        projectId: req.params.projectId,
        tenantId:  req.tenantId,
        isDeleted: false,
        "comments._id":       req.params.commentId,
        "comments.createdBy": req.userId,  // only author
      },
      { $pull: { comments: { _id: req.params.commentId } } },
      { new: true }
    );
    if (!task) { res.status(404).json({ message: "Comment not found or not authorized" }); return; }
    res.status(200).json({ message: "Comment deleted" });
  } catch (err: unknown) {
    res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
};