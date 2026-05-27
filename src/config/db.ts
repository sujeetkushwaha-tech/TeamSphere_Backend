import mongoose from "mongoose";

import env from "./env";

const connectDB = async () => {
  try {
    await mongoose.connect(env.MONGO_URI);

    console.log("MongoDB Connected");

    // Drop stale indexes that were removed from the schema
    await mongoose.connection.db!
      .collection("tenants")
      .dropIndex("slug_1")
      .catch(() => {});
  } catch (error) {
    console.log("MongoDB Connection Error:", error);

    process.exit(1);
  }
};

export default connectDB;