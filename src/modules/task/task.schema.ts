import mongoose from "mongoose";
import { z } from "zod";

const objectIdValidator = (val: string) => mongoose.Types.ObjectId.isValid(val);

export const createTaskSchema = z.object({
  title: z.string().min(2, "Task title must be at least 2 characters"),

  description: z.string().optional(),

  assignedTo: z
    .array(z.string().refine(objectIdValidator, { message: "Invalid user ID" }))
    .optional()
    .default([]),

  dueDate: z
    .string()
    .optional()
    .refine((val) => !val || !isNaN(Date.parse(val)), { message: "Invalid due date format" }),

  priority: z.enum(["low", "medium", "high"]).default("medium"),

  projectId: z
    .string()
    .refine(objectIdValidator, { message: "Invalid project ID" }),
});

export const updateTaskSchema = z.object({
  title: z.string().min(2, "Task title must be at least 2 characters").optional(),

  description: z.string().optional(),

  assignedTo: z
    .array(z.string().refine(objectIdValidator, { message: "Invalid user ID" }))
    .optional(),

  dueDate: z
    .string()
    .optional()
    .refine((val) => !val || !isNaN(Date.parse(val)), { message: "Invalid due date format" }),

  priority: z.enum(["low", "medium", "high"]).optional(),

  status: z.enum(["todo", "in-progress", "in-review", "done"]).optional(),
});
