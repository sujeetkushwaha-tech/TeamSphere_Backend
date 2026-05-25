import { Document } from "mongoose";

export interface ITenant extends Document {
  name: string;
  slug: string;
  plan: string;
  isActive: boolean;
}