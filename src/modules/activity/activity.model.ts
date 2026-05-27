import mongoose from "mongoose";

/**
 * ActivityLog Schema (Bonus)
 * Tracks who did what within a tenant.
 * Append-only — never updated or deleted.
 *
 * Usage: await ActivityLog.create({ tenantId, userId, action, resource, resourceId, meta })
 */
const activityLogSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // e.g. "project.create", "task.update", "user.invite"
    action: {
      type: String,
      required: true,
    },
    // e.g. "project", "task", "user"
    resource: {
      type: String,
      required: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Extra context (e.g. { from: "todo", to: "done" })
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    // Activity logs are append-only — disable update/delete via hooks if needed
  }
);

activityLogSchema.index({ tenantId: 1, createdAt: -1 });
activityLogSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });
activityLogSchema.index({ tenantId: 1, resource: 1, resourceId: 1 });

export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);