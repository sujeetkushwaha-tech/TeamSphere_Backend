import mongoose from "mongoose";

/**
 * Task Schema — Updated for assignment compliance
 * - isOverdue virtual field
 * - overdue computed at query time via aggregation
 */
const commentSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    assignedTo: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["todo", "in-progress", "in-review", "done"],
      default: "todo",
    },
    dueDate: { type: Date, default: null },
    comments: { type: [commentSchema], default: [] },
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: isOverdue — true if dueDate passed and task not done
taskSchema.virtual("isOverdue").get(function () {
  if (!this.dueDate) return false;
  if (this.status === "done") return false;
  return new Date() > this.dueDate;
});

taskSchema.index({ tenantId: 1, isDeleted: 1 });
taskSchema.index({ tenantId: 1, projectId: 1, isDeleted: 1 });
taskSchema.index({ tenantId: 1, assignedTo: 1, isDeleted: 1 });
taskSchema.index({ tenantId: 1, projectId: 1, status: 1, isDeleted: 1 });
// Index for overdue queries (dueDate < now, status != done)
taskSchema.index({ tenantId: 1, dueDate: 1, status: 1, isDeleted: 1 });

export const Task = mongoose.model("Task", taskSchema);