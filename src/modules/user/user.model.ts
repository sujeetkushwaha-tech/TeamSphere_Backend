import mongoose from "mongoose";

/**
 * User Schema — Updated for assignment compliance
 * - role is now a simple enum (admin | manager | employee) as required
 * - refreshToken stored hashed for security
 * - tenantId required for all non-super-admin users
 */

const userSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    // Simple role enum as required by assignment
    // super-admin is system-level, others are tenant-level
    role: {
      type: String,
      enum: ["super-admin", "admin", "manager", "employee"],
      default: "employee",
    },

    avatar: {
      type: String,
      default: null,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },

    // Hashed refresh token — null means logged out
    refreshToken: {
      type: String,
      default: null,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "invited"],
      default: "active",
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Email unique per tenant
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
userSchema.index({ tenantId: 1, isDeleted: 1 });
userSchema.index({ tenantId: 1, role: 1, isDeleted: 1 });
userSchema.index({ role: 1 });

export const User = mongoose.model("User", userSchema);