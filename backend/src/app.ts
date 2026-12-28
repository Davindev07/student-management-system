import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { createStudentRouter } from "./modules/students/student.routes.js";
import type { StudentRepository } from "./modules/students/student.repository.js";
import { errorHandler, notFoundHandler } from "./utilities/errors.js";

export interface CreateAppOptions {
  studentRepository: StudentRepository;
  allowedOrigin?: string;
  enableRateLimit?: boolean;
}

/**
 * Modular monolith Express application factory.
 * Keeps HTTP wiring decoupled from MongoDB connection lifecycle so tests can
 * inject synthetic repositories safely.
 */
export function createApp(options: CreateAppOptions): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors(
      options.allowedOrigin
        ? { origin: options.allowedOrigin, credentials: true }
        : { origin: false }
    )
  );
  app.use(express.json({ limit: "64kb" }));

  if (options.enableRateLimit !== false) {
    app.use(
      "/api",
      rateLimit({
        windowMs: 60_000,
        limit: 120,
        standardHeaders: "draft-7",
        legacyHeaders: false
      })
    );
  }

  app.get("/", (_req, res) => {
    res.json({
      service: "academic-platform-api",
      status: "ok",
      phase: "1-foundation",
      note: "Legacy routes preserved; authentication and RBAC scheduled for Phase 2."
    });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "healthy" });
  });

  app.use("/api/students", createStudentRouter(options.studentRepository));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
