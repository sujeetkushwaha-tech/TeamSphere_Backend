import mongoose from "mongoose";

/**
 * Project Schema
 * A workspace that groups tasks. Always belongs to a tenant.
 *
 * Members must belong to the same tenant — enforced at the service layer
 * when adding members (query User by { _id, tenantId } to verify).
 */
const projectSchema = new mongoose.Schema(
  {
    // Required: every project must belong to a tenant
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Users who have access to this project (must all belong to same tenantId)
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    status: {
      type: String,
      enum: ["active", "archived", "completed"],
      default: "active",
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// All active projects for a tenant (most common query)
projectSchema.index({ tenantId: 1, isDeleted: 1 });

// Filter by status within a tenant
projectSchema.index({ tenantId: 1, status: 1, isDeleted: 1 });

// Find all projects a specific user is a member of within a tenant
projectSchema.index({ tenantId: 1, members: 1, isDeleted: 1 });

export const Project = mongoose.model("Project", projectSchema);