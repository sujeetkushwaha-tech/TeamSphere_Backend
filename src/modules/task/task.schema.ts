import mongoose from "mongoose";
import { z } from "zod";

/* =========================
   Create Task Schema
========================= */

export const createTaskSchema =
  z.object({
    title: z
      .string()
      .min(
        2,
        "Task title must be at least 2 characters",
      ),

    description:
      z.string().optional(),

    assignedTo: z
      .string()
      .optional()
      .refine(
        (val) =>
          !val ||
          mongoose.Types.ObjectId.isValid(
            val,
          ),
        {
          message:
            "Invalid assignedTo user ID",
        },
      ),

    dueDate: z
      .string()
      .optional()
      .refine(
        (val) =>
          !val ||
          !isNaN(
            Date.parse(val),
          ),
        {
          message:
            "Invalid due date format",
        },
      ),

    priority: z
      .enum([
        "low",
        "medium",
        "high",
      ])
      .default("medium"),

    projectId: z
      .string()
      .refine(
        (val) =>
          mongoose.Types.ObjectId.isValid(
            val,
          ),
        {
          message:
            "Invalid project ID",
        },
      ),
  });

/* =========================
   Update Task Schema
========================= */

export const updateTaskSchema =
  z.object({
    title: z
      .string()
      .min(
        2,
        "Task title must be at least 2 characters",
      )
      .optional(),

    description:
      z.string().optional(),

    assignedTo: z
      .string()
      .optional()
      .refine(
        (val) =>
          !val ||
          mongoose.Types.ObjectId.isValid(
            val,
          ),
        {
          message:
            "Invalid assignedTo user ID",
        },
      ),

    dueDate: z
      .string()
      .optional()
      .refine(
        (val) =>
          !val ||
          !isNaN(
            Date.parse(val),
          ),
        {
          message:
            "Invalid due date format",
        },
      ),

    priority: z
      .enum([
        "low",
        "medium",
        "high",
      ])
      .optional(),

    status: z
      .enum([
        "todo",
        "in-progress",
        "done",
      ])
      .optional(),
  });