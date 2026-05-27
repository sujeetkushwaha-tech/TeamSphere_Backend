import mongoose from "mongoose";

/**
 * Permission Schema
 * Defines what actions can be performed on a resource.
 * 
 * Two tiers:
 *  - Global permissions (tenantId = null): seeded by the system, available to all tenants.
 *  - Tenant permissions (tenantId set): custom permissions created per tenant.
 *
 * Example: { resource: "project", action: "delete" }
 */
const permissionSchema = new mongoose.Schema(
  {
    // null = global/system permission; ObjectId = tenant-specific permission
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },

    // Human-readable identifier, e.g. "project:delete"
    // Unique per tenant (or globally if tenantId is null) — enforced via compound index below
    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    // The domain object this permission applies to, e.g. "project", "task", "user"
    resource: {
      type: String,
      required: true,
      trim: true,
    },

    // The operation allowed on the resource
    action: {
      type: String,
      enum: ["create", "read", "update", "delete", "manage"],
      required: true,
    },

    // System-seeded permissions are protected from tenant deletion
    isSystem: {
      type: Boolean,
      default: false,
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

// Name must be unique within the same tenant scope (null tenantId = global)
permissionSchema.index(
  { tenantId: 1, name: 1 },
  { unique: true }
);

// Efficient lookup: all active permissions for a tenant
permissionSchema.index({ tenantId: 1, isDeleted: 1 });

// Lookup by resource+action (e.g. middleware permission checks)
permissionSchema.index({ tenantId: 1, resource: 1, action: 1 });

export const Permission = mongoose.model("Permission", permissionSchema);