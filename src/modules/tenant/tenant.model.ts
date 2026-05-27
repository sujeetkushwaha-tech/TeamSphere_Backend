import mongoose from "mongoose";

/**
 * Tenant Schema
 * Root entity for the multi-tenant system.
 * Every other model references this via tenantId.
 */
const tenantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
    },

    // Soft delete: never physically delete a tenant
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

tenantSchema.index({ isDeleted: 1 });
tenantSchema.index({ status: 1, isDeleted: 1 });

export const Tenant = mongoose.model("Tenant", tenantSchema);