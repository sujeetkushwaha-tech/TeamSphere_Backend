import { Project } from "./project.model";
import { User } from "../user/user.model";
import { Task } from "../task/task.model";

import asyncHandler from "../../common/utils/asyncHandler";
import AppError from "../../common/utils/AppError";
import apiResponse from "../../common/utils/apiResponse";
import logger from "../../common/logger/logger";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/projects
 * Admin sees all tenant projects; others see only their memberships.
 */
export const getProjects = asyncHandler(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page  as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const skip  = (page - 1) * limit;

  const filter: Record<string, unknown> = { tenantId: req.tenantId, isDeleted: false };

  if (req.query.status)           filter.status  = req.query.status;
  if (req.query.myProjects === "true") filter.members = req.userId;

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .populate("createdBy", "name email")
      .populate("members",   "name email avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Project.countDocuments(filter),
  ]);

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Projects fetched",
      data: { projects, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/projects/:id
 */
export const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.id, tenantId: req.tenantId, isDeleted: false,
  })
    .populate("createdBy", "name email avatar")
    .populate("members",   "name email avatar status")
    .lean();

  if (!project) throw new AppError("Project not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Project fetched", data: { project } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/projects
 * Admin/Manager only. Creator is auto-added as a member.
 */
export const createProject = asyncHandler(async (req, res) => {
  const { name, description, members } = req.body;

  if (members?.length) {
    const validMembers = await User.find({
      _id: { $in: members }, tenantId: req.tenantId, isDeleted: false,
    }).lean();

    if (validMembers.length !== members.length)
      throw new AppError("One or more members do not belong to this tenant", 400);
  }

  const memberSet = new Set<string>([req.userId, ...(members || [])]);

  const project = await Project.create({
    tenantId:  req.tenantId as string,
    name,
    description,
    createdBy: req.userId,
    members:   Array.from(memberSet),
    status:    "active",
  });

  logger.info(`Project created: ${name} | tenant: ${req.tenantId} | by: ${req.userId}`);

  res.status(201).json(
    apiResponse({ success: true, message: "Project created", data: { project } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * PATCH /api/v1/projects/:id
 * Update name, description, or status.
 */
export const updateProject = asyncHandler(async (req, res) => {
  const { name, description, status } = req.body;

  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $set: { name, description, status } },
    { new: true, runValidators: true },
  );

  if (!project) throw new AppError("Project not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Project updated", data: { project } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/projects/:id/members
 * All added members must belong to this tenant.
 */
export const addMembers = asyncHandler(async (req, res) => {
  const { memberIds } = req.body;

  const validUsers = await User.find({
    _id: { $in: memberIds }, tenantId: req.tenantId, isDeleted: false,
  }).lean();

  if (validUsers.length !== memberIds.length)
    throw new AppError("One or more users do not belong to this tenant", 400);

  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $addToSet: { members: { $each: memberIds } } },
    { new: true },
  ).populate("members", "name email avatar");

  if (!project) throw new AppError("Project not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Members added", data: { project } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/projects/:id/members/:userId
 */
export const removeMember = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $pull: { members: req.params.userId } },
    { new: true },
  );

  if (!project) throw new AppError("Project not found", 404);

  res.status(200).json(
    apiResponse({ success: true, message: "Member removed", data: { project } }),
  );
});

// ─────────────────────────────────────────────────────────────────────────────

/**
 * DELETE /api/v1/projects/:id
 * Soft-deletes project and cascades to all its tasks.
 */
export const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, isDeleted: false },
    { $set: { isDeleted: true } },
    { new: true },
  );

  if (!project) throw new AppError("Project not found", 404);

  await Task.updateMany(
    { projectId: project._id, tenantId: req.tenantId },
    { $set: { isDeleted: true } },
  );

  logger.info(`Project soft-deleted: ${project._id} | tenant: ${req.tenantId}`);

  res.status(200).json(
    apiResponse({ success: true, message: "Project and its tasks deleted" }),
  );
});
