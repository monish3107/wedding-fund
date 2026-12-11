import mongoose from "mongoose";
import { requireEnv } from "./env";
import { initModels } from "@/models";

const g = globalThis as unknown as { _mongooseConn?: Promise<typeof mongoose> | null };

export async function connectDb(): Promise<typeof mongoose> {
  if (!g._mongooseConn) {
    g._mongooseConn = mongoose
      .connect(requireEnv("MONGODB_URI"), {
        dbName: process.env.MONGODB_DB_NAME || undefined,
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
      })
      .then(async (m) => {
        await initModels();
        return m;
      })
      .catch((e) => {
        g._mongooseConn = null;
        throw e;
      });
  }
  return g._mongooseConn;
}
