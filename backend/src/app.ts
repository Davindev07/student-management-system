import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { createCsrfGuard } from "./middleware/auth.js";
import { createAcademicsRouter } from "./modules/academics/academics.routes.js";
import { createAnalyticsRouter, createReportsRouter } from "./modules/analytics/analytics.routes.js";
import { createAuditRouter } from "./modules/audit/audit.routes.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { createGuardiansRouter } from "./modules/guardians/guardians.routes.js";
import { createInstitutionRouter } from "./modules/institutions/institution.routes.js";
import { createInvitationsRouter } from "./modules/invitations/invitations.routes.js";
import { createAssessmentsRouter } from "./modules/operations/assessments.routes.js";
import { createAssignmentsRouter } from "./modules/operations/assignments.routes.js";
import { createAttendanceRouter } from "./modules/operations/attendance.routes.js";
import { createCalendarRouter } from "./modules/operations/calendar.routes.js";
import { createLeavesRouter } from "./modules/operations/leaves.routes.js";
import { createNoticesRouter } from "./modules/operations/notices.routes.js";
import { createSearchRouter } from "./modules/operations/search.routes.js";
import { createTimetableRouter } from "./modules/operations/timetable.routes.js";
import { createFacultyV1Router, createStudentsV1Router } from "./modules/profiles/profiles.routes.js";
import { createStudentRouter } from "./modules/students/student.routes.js";
import type { StudentRepository } from "./modules/students/student.repository.js";
import { createUsersRouter } from "./modules/users/users.routes.js";
import { createSandboxRouter } from "./modules/sandbox/sandbox.routes.js";
import { createWorkspaceRouter } from "./modules/workspace/workspace.routes.js";
import { errorHandler, notFoundHandler } from "./utilities/errors.js";

export interface CreateAppOptions {
  studentRepository: StudentRepository;
  allowedOrigin?: string;
  enableRateLimit?: boolean;
  isProduction?: boolean;
  enableLegacyRoutes?: boolean;
  enableV1Routes?: boolean;
}

/**
 * Modular monolith Express application factory.
 * - `/api/v1/*`: Authenticated, CSRF-protected, RBAC-enforced Phase 2 platform APIs.
 * - `/api/students`: Legacy Phase 1 compatibility route (disabled in production cutover
 *   once all consumers migrate to `/api/v1/students`).
 */
export function createApp(options: CreateAppOptions): Express {
  const app = express();
  const isProduction = Boolean(options.isProduction ?? process.env.NODE_ENV === "production");

  app.disable("x-powered-by");
  if (isProduction) {
    app.set("trust proxy", 1);
  }
  app.use(helmet());
  app.use(
    cors(
      options.allowedOrigin
        ? { origin: options.allowedOrigin, credentials: true }
        : { origin: false }
    )
  );
  app.use(cookieParser());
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
      service: "scholia-academic-os-api",
      status: "ok",
      version: "1.0.0"
    });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "healthy" });
  });

  // Versioned Authenticated API (/api/v1) — never cached by shared proxies or browsers
  if (options.enableV1Routes !== false) {
    app.use("/api/v1", (_req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Pragma", "no-cache");
      next();
    });
    const csrfGuard = createCsrfGuard(options.allowedOrigin);
    app.use("/api/v1", csrfGuard);
    app.use("/api/v1/auth", createAuthRouter({ isProduction, enableRateLimit: options.enableRateLimit, csrfGuard }));
    app.use("/api/v1/invitations", createInvitationsRouter({ enableRateLimit: options.enableRateLimit }));
    app.use("/api/v1/sandbox", createSandboxRouter({ isProduction, enableRateLimit: options.enableRateLimit, csrfGuard }));
    app.use("/api/v1/institution", createInstitutionRouter());
    app.use("/api/v1/users", createUsersRouter());
    app.use("/api/v1/academics", createAcademicsRouter());
    app.use("/api/v1/students", createStudentsV1Router());
    app.use("/api/v1/faculty", createFacultyV1Router());
    app.use("/api/v1/guardians", createGuardiansRouter());
    app.use("/api/v1/audit", createAuditRouter());
    app.use("/api/v1/workspace", createWorkspaceRouter());
    app.use("/api/v1/attendance", createAttendanceRouter());
    app.use("/api/v1/timetable", createTimetableRouter());
    app.use("/api/v1/assessments", createAssessmentsRouter());
    app.use("/api/v1/assignments", createAssignmentsRouter());
    app.use("/api/v1/leaves", createLeavesRouter());
    app.use("/api/v1/notices", createNoticesRouter());
    app.use("/api/v1/calendar", createCalendarRouter());
    app.use("/api/v1/search", createSearchRouter());
    app.use("/api/v1/analytics", createAnalyticsRouter());
    app.use("/api/v1/reports", createReportsRouter());
  }

  // Legacy Phase 1 compatibility route for unit tests / local transition only
  if (options.enableLegacyRoutes !== false) {
    app.use("/api/students", createStudentRouter(options.studentRepository));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
