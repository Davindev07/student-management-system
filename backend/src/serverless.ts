import type { Request, Response } from "express";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { loadEnv } from "./config/env.js";
import { mongooseStudentRepository } from "./modules/students/student.repository.js";

/**
 * Serverless Express handler prepared for Phase 5 Vercel cutover.
 * - Legacy unauthenticated `/api/students` routes are unconditionally disabled.
 * - Uses deduplicated MongoDB connection caching across warm invocations.
 * - Fails closed if required production env vars are missing.
 */
const env = loadEnv();
const app = createApp({
  studentRepository: mongooseStudentRepository,
  allowedOrigin: env.FRONTEND_URL,
  isProduction: env.NODE_ENV === "production",
  enableLegacyRoutes: false
});

export default async function handler(req: Request, res: Response): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  app(req, res);
}
