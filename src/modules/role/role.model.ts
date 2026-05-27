import mongoose from "mongoose";

/**
 * Role Schema
 * Groups permissions together and is assigned to users within a tenant.
 *
 * Two tiers:
 *  - System roles (tenantId = null, isSystem = true): e.g. "super-admin".
 *    Seeded at startup, cannot be modified or deleted.
 *  - Tenant roles (tenantId set): e.g. "admin", "manager", "employee".
 *    Created/customized per tenant.
 *
 * Design: a tenant admin can create custom roles (e.g. "billing-manager")
 * by combining permissions. The default roles can be seeded from system roles.
 */
const roleSchema = new mongoose.Schema(
  {
    // null = system-level role (e.g. super-admin); ObjectId = tenant role
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },

    // e.g. "admin", "manager", "employee", "billing-manager"
    // Unique per tenant — enforced via compound index below
    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    // References to Permission documents (mix of global + tenant-specific)
    permissions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Permission",
      },
    ],

    // System roles are seeded and cannot be modified or deleted by tenants
    isSystem: {
      type: Boolean,
      default: false,
    },

    // Default roles are auto-assigned when a tenant is provisioned
    isDefault: {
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

// Role name must be unique within the same tenant scope
roleSchema.index(
  { tenantId: 1, name: 1 },
  { unique: true }
);

// Efficient lookup: all active roles for a tenant
roleSchema.index({ tenantId: 1, isDeleted: 1 });

export const Role = mongoose.model("Role", roleSchema);