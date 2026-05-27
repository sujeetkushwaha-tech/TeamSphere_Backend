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

    // URL-safe unique identifier for the tenant (e.g. "acme-corp")
    // Used for subdomain routing or API headers (x-tenant-slug)
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    // Contact email for billing/notifications
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    // Subscription plan - useful for feature-gating per tenant
    plan: {
      type: String,
      enum: ["free", "starter", "pro", "enterprise"],
      default: "free",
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

// Slug must be unique only among non-deleted tenants.
// This allows reuse of a slug if a tenant is soft-deleted.
tenantSchema.index(
  { slug: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
  }
);

tenantSchema.index({ isDeleted: 1 });
tenantSchema.index({ status: 1, isDeleted: 1 });

export const Tenant = mongoose.model("Tenant", tenantSchema);