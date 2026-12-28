import mongoose from "mongoose";
import { logger } from "./logger-bridge.js";

let pendingConnection: Promise<typeof mongoose> | null = null;

/**
 * Connects to MongoDB with promise deduplication so concurrent serverless
 * requests share a single connection handshake.
 */
export async function connectDatabase(mongoUri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!pendingConnection) {
    pendingConnection = mongoose
      .connect(mongoUri)
      .then((conn) => {
        logger.info("MongoDB connected");
        return conn;
      })
      .catch((err) => {
        pendingConnection = null;
        throw err;
      });
  }

  await pendingConnection;
}
