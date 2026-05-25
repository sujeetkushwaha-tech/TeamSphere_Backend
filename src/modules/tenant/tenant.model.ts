import mongoose, { Schema } from "mongoose";

import { ITenant } from "./tenant.interface";

const tenantSchema = new Schema<ITenant>(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    plan: {
      type: String,
      enum: ["free", "pro", "enterprise"],
      default: "free"
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

const Tenant = mongoose.model<ITenant>(
  "Tenant",
  tenantSchema
);

export default Tenant;