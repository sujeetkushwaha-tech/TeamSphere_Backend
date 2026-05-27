import { Task } from "./task.model";
import { Project } from "../project/project.model";
import { User } from "../user/user.model";
import { ActivityLog } from "../activity/activity.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";
import logger from "../../common/logger/logger";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/projects/:projectId/tasks
 */
export const getTasks = asyncHandler(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const skip  = (page - 1) * limit;

  const project = await Project.findOne({
    _id: req.params.projectId, tenantId: req.tenantId, isDeleted: false,
  }).lean();
  if (!project) throw new AppError("Project not found", 404);

  const filter: Record<string, unknown> = {
    tenantId:  req.tenantId,
    projectId: req.params.projectId,
    isDeleted: false,
  };

  if (req.query.status)     filter.status   = req.query.status;
  if (req.query.priority)   filter.priority = req.query.priority;
  if (req.query.assignedTo) filter.assignedTo = { $in: [req.query.assignedTo] };
  if (req.query.mine === "true") filter.assignedTo = { $in: [req.userId] };

  if (req.query.overdue === "true") {
    filter.dueDate = { $lt: new Date(), $ne: null };
    filter.status  = { $ne: "done" };
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate("assignedTo",         "name email avatar")
      .populate("createdBy",          "name email")
      .populate("comments.createdBy", "name avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Task.countDocuments(filter),
  ]);

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Tasks fetched",
      data: { tasks, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/projects/:projectId/tasks/:id
 */
export const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false,
  })
    .populate("assignedTo",         "name email avatar")
    .populate("createdBy",          "name email avatar")
    .populate("comments.createdBy", "name avatar")
    .lean({ virtuals: true });

  if (!task) throw new AppError("Task not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Task fetched", data: { task } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/projects/:projectId/tasks
 * Admin/Manager only.
 */
export const createTask = asyncHandler(async (req, res) => {
  const { title, description, assignedTo, priority, status, dueDate } = req.body;

  const project = await Project.findOne({
    _id: req.params.projectId, tenantId: req.tenantId, isDeleted: false,
  }).lean();
  if (!project) throw new AppError("Project not found", 404);

  const assignedToArr: string[] = Array.isArray(assignedTo) ? assignedTo : (assignedTo ? [assignedTo] : []);

  if (assignedToArr.length > 0) {
    const count = await User.countDocuments({
      _id: { $in: assignedToArr },
      tenantId: req.tenantId,
      isDeleted: false,
    });
    if (count !== assignedToArr.length) throw new AppError("One or more assignees do not belong to this tenant", 400);
  }

  const task = await Task.create({
    tenantId:   req.tenantId as string,
    projectId:  req.params.projectId as string,
    title,
    description,
    assignedTo: assignedToArr,
    priority:   priority || "medium",
    status:     status   || "todo",
    dueDate:    dueDate  || null,
    createdBy:  req.userId,
  });

  await ActivityLog.create({
    tenantId:   req.tenantId as string,
    userId:     req.userId,
    action:     "task.create",
    resource:   "task",
    resourceId: task._id,
    meta:       { title, projectId: req.params.projectId },
  });

  logger.info(`Task created: "${title}" | project: ${req.params.projectId} | by: ${req.userId}`);

  res.status(201).json(
    apiResponse({ success: true, message: "Task created", data: { task } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/projects/:projectId/tasks/:id
 */
export const updateTask = asyncHandler(async (req, res) => {
  const isEmployee = req.role === "employee";

  let updateData: Record<string, unknown>;

  if (isEmployee) {
    if (!req.body.status) throw new AppError("Employees can only update task status", 400);
    updateData = { status: req.body.status };
  } else {
    const { title, description, assignedTo, priority, status, dueDate } = req.body;

    const assignedToArr: string[] = Array.isArray(assignedTo) ? assignedTo : (assignedTo ? [assignedTo] : []);

    if (assignedToArr.length > 0) {
      const count = await User.countDocuments({
        _id: { $in: assignedToArr },
        tenantId: req.tenantId,
        isDeleted: false,
      });
      if (count !== assignedToArr.length) throw new AppError("One or more assignees do not belong to this tenant", 400);
    }

    updateData = { title, description, assignedTo: assignedToArr, priority, status, dueDate };
  }

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
    { $set: updateData },
    { new: true, runValidators: true },
  )
    .populate("assignedTo", "name email avatar")
    .populate("createdBy",  "name email");

  if (!task) throw new AppError("Task not found", 404);

  await ActivityLog.create({
    tenantId:   req.tenantId as string,
    userId:     req.userId,
    action:     "task.update",
    resource:   "task",
    resourceId: task._id,
    meta:       updateData,
  });

  res.status(200).json(
    apiResponse({ success: true, message: "Task updated", data: { task } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/projects/:projectId/tasks/:id
 */
export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
    { $set: { isDeleted: true } },
    { new: true },
  );

  if (!task) throw new AppError("Task not found", 404);

  await ActivityLog.create({
    tenantId:   req.tenantId as string,
    userId:     req.userId,
    action:     "task.delete",
    resource:   "task",
    resourceId: task._id,
    meta:       {},
  });

  logger.info(`Task soft-deleted: ${task._id} | by: ${req.userId}`);

  res.status(200).json(
    apiResponse({ success: true, message: "Task deleted" }),
  );
});

// ─── Comments ─────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/projects/:projectId/tasks/:id/comments
 */
export const addComment = asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) throw new AppError("Comment content is required", 400);

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, projectId: req.params.projectId, tenantId: req.tenantId, isDeleted: false },
    { $push: { comments: { content, createdBy: req.userId } } },
    { new: true },
  ).populate("comments.createdBy", "name avatar");

  if (!task) throw new AppError("Task not found", 404);

  const newComment = task.comments[task.comments.length - 1];

  res.status(201).json(
    apiResponse({ success: true, message: "Comment added", data: { comment: newComment } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/projects/:projectId/tasks/:id/comments/:commentId
 */
export const deleteComment = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndUpdate(
    {
      _id:                   req.params.id,
      projectId:             req.params.projectId,
      tenantId:              req.tenantId,
      isDeleted:             false,
      "comments._id":        req.params.commentId,
      "comments.createdBy":  req.userId,
    },
    { $pull: { comments: { _id: req.params.commentId } } },
    { new: true },
  );

  if (!task) throw new AppError("Comment not found or not authorized", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Comment deleted" }),
  );
});
