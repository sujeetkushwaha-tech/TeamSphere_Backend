import mongoose from "mongoose";

import { Task } from "../task/task.model";
import { Project } from "../project/project.model";

import asyncHandler from "../../common/utils/asyncHandler";
import apiResponse from "../../common/utils/apiResponse";

// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/dashboard
 * All stats scoped to req.tenantId.
 * Uses MongoDB aggregation pipelines as required by the assignment.
 */
export const getDashboard = asyncHandler(async (req, res) => {
  const tenantId = new mongoose.Types.ObjectId(req.tenantId!);
  const now = new Date();

  const [
    projectStats,
    taskByStatus,
    overdueCount,
    taskByPriority,
    recentTasks,
    upcomingDueTasks,
  ] = await Promise.all([

    // 1. Total projects breakdown by status
    Project.aggregate([
      { $match: { tenantId, isDeleted: false } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      {
        $group: {
          _id: null,
          total:    { $sum: "$count" },
          byStatus: { $push: { status: "$_id", count: "$count" } },
        },
      },
      { $project: { _id: 0, total: 1, byStatus: 1 } },
    ]),

    // 2. Tasks grouped by status
    Task.aggregate([
      { $match: { tenantId, isDeleted: false } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      {
        $group: {
          _id: null,
          total:    { $sum: "$count" },
          byStatus: { $push: { status: "$_id", count: "$count" } },
        },
      },
      { $project: { _id: 0, total: 1, byStatus: 1 } },
    ]),

    // 3. Overdue task count (dueDate < now AND status != done)
    Task.aggregate([
      {
        $match: {
          tenantId,
          isDeleted: false,
          status:  { $ne: "done" },
          dueDate: { $lt: now, $ne: null },
        },
      },
      { $count: "overdueCount" },
    ]),

    // 4. Tasks grouped by priority
    Task.aggregate([
      { $match: { tenantId, isDeleted: false } },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
      { $project: { _id: 0, priority: "$_id", count: 1 } },
      { $sort: { count: -1 } },
    ]),

    // 5. 5 most recently created tasks
    Task.aggregate([
      { $match: { tenantId, isDeleted: false } },
      { $sort: { createdAt: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from:      "users",
          localField: "assignedTo",
          foreignField: "_id",
          as:        "assignedTo",
          pipeline: [{ $project: { name: 1, email: 1, avatar: 1 } }],
        },
      },
      {
        $lookup: {
          from:      "projects",
          localField: "projectId",
          foreignField: "_id",
          as:        "project",
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      {
        $project: {
          title: 1, status: 1, priority: 1, dueDate: 1, createdAt: 1,
          assignedTo: { $arrayElemAt: ["$assignedTo", 0] },
          project:    { $arrayElemAt: ["$project", 0] },
        },
      },
    ]),

    // 6. Tasks due in the next 7 days
    Task.aggregate([
      {
        $match: {
          tenantId,
          isDeleted: false,
          status:  { $ne: "done" },
          dueDate: {
            $gte: now,
            $lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      },
      { $sort: { dueDate: 1 } },
      { $limit: 10 },
      {
        $lookup: {
          from:      "projects",
          localField: "projectId",
          foreignField: "_id",
          as:        "project",
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      {
        $project: {
          title: 1, status: 1, priority: 1, dueDate: 1,
          project: { $arrayElemAt: ["$project", 0] },
        },
      },
    ]),
  ]);

  const projects = projectStats[0] || { total: 0, byStatus: [] };
  const tasks    = taskByStatus[0] || { total: 0, byStatus: [] };
  const overdue  = overdueCount[0]?.overdueCount || 0;

  res.status(200).json(
    apiResponse({
      success: true,
      message: "Dashboard stats fetched",
      data: {
        projects: {
          total:    projects.total,
          byStatus: projects.byStatus,
        },
        tasks: {
          total:      tasks.total,
          byStatus:   tasks.byStatus,
          byPriority: taskByPriority,
          overdue,
        },
        recentTasks,
        upcomingDueTasks,
      },
    }),
  );
});
