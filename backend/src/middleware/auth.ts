import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  SESSION_COOKIE_NAME,
  hasPermission,
  type Permission,
  type PlatformRole
} from "../config/rbac.js";
import { RateLimitBucketModel, SessionModel, UserModel } from "../modules/core/models.js";
import { MfaFactorModel } from "../modules/operations/models.js";
import { recordAuditEvent } from "../modules/audit/audit.service.js";
import { hashOpaqueToken, safeEqualStrings } from "../utilities/crypto.js";
import { AppError } from "../utilities/errors.js";

export interface AuthContext {
  userId: string;
  institutionId: string;
  email: string;
  fullName: string;
  roles: PlatformRole[];
  sessionId: string;
  csrfToken: string;
  mustChangePassword: boolean;
  mfaEnrollmentRequired: boolean;
  impersonatedByUserId?: string;
  impersonatedByEmail?: string;
}

const DEFAULT_DEMO_SWITCHER_ADMINS = ["admin@scholia.example"];

export function isAuthorizedDemoSwitcherAdminEmail(email: string): boolean {
  const extra = (process.env.DEMO_SWITCHER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_DEMO_SWITCHER_ADMINS, ...extra]);
  return allowed.has(email.trim().toLowerCase());
}

/**
 * Policy check for mandatory administrator TOTP MFA.
 * Enabled by default in production; toggleable in isolated tests via REQUIRE_ADMIN_MFA.
 */
export function isAdminMfaMandatory(): boolean {
  if (process.env.REQUIRE_ADMIN_MFA === "true") return true;
  if (process.env.REQUIRE_ADMIN_MFA === "false") return false;
  return process.env.NODE_ENV === "production";
}

const MFA_ENROLLMENT_ALLOWED_PATHS = new Set([
  "/api/v1/auth/me",
  "/api/v1/auth/logout",
  "/api/v1/auth/mfa/status",
  "/api/v1/auth/mfa/setup",
  "/api/v1/auth/mfa/confirm"
]);

const IMPERSONATION_BLOCKED_PREFIXES = [
  "/api/v1/auth/change-password",
  "/api/v1/auth/revoke-sessions",
  "/api/v1/auth/admin/reset-token",
  "/api/v1/auth/mfa/",
  "/api/v1/auth/sessions"
];

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthContext;
  }
}

export function getCookieOptions(maxAgeMs: number, httpOnly: boolean, isProduction: boolean) {
  return {
    httpOnly,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeMs
  };
}

export function clearAuthCookies(res: Response, isProduction: boolean): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/"
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    path: "/"
  });
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Authenticates requests strictly from the opaque HttpOnly session cookie.
 * Stores/queries only the SHA-256 hash of the token in MongoDB.
 * Automatically enforces CSRF token verification on state-changing requests.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== "string" || rawToken.length < 20) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const session = await SessionModel.findOne({
      tokenHash,
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() }
    }).lean();

    if (!session) {
      next(new AppError(401, "SESSION_EXPIRED", "Your session has expired. Sign in again."));
      return;
    }

    const user = await UserModel.findById(session.userId).lean();
    if (!user || user.status !== "active") {
      next(new AppError(401, "ACCOUNT_INACTIVE", "This account is inactive or unavailable."));
      return;
    }

    if (String(user.institutionId) !== String(session.institutionId)) {
      next(new AppError(401, "SESSION_INVALID", "Session scope is invalid."));
      return;
    }

    // Continuously verify the original demo administrator remains active, authorized, and MFA-enrolled
    // throughout every request made during an impersonated session.
    if (session.impersonatedByUserId) {
      const [originalAdmin, adminMfaActive] = await Promise.all([
        UserModel.findOne({
          _id: session.impersonatedByUserId,
          institutionId: session.institutionId,
          status: "active",
          roles: "administrator"
        })
          .select("email")
          .lean(),
        isAdminMfaMandatory()
          ? MfaFactorModel.exists({
              userId: session.impersonatedByUserId,
              institutionId: session.institutionId,
              enabled: true
            })
          : Promise.resolve(true)
      ]);
      if (
        !originalAdmin ||
        !isAuthorizedDemoSwitcherAdminEmail(originalAdmin.email) ||
        !adminMfaActive
      ) {
        await SessionModel.updateOne(
          { _id: session._id },
          { $set: { revokedAt: new Date() } }
        );
        void recordAuditEvent({
          institutionId: String(session.institutionId),
          actorUserId: String(session.impersonatedByUserId),
          actorRoles: ["administrator"],
          action: "security.impersonation_revoked",
          resourceType: "session",
          resourceId: String(session._id),
          outcome: "denied",
          metadata: {
            reason: !originalAdmin
              ? "original_admin_inactive_or_demoted"
              : !isAuthorizedDemoSwitcherAdminEmail(originalAdmin.email)
                ? "original_admin_unlisted"
                : "original_admin_mfa_invalid"
          }
        });
        next(new AppError(401, "SESSION_INVALID", "Original administrator session authorization is no longer valid."));
        return;
      }
    }

    req.auth = {
      userId: String(user._id),
      institutionId: String(user.institutionId),
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      sessionId: String(session._id),
      csrfToken: session.csrfToken,
      mustChangePassword: Boolean(user.mustChangePassword),
      mfaEnrollmentRequired: Boolean(session.mfaEnrollmentRequired),
      ...(session.impersonatedByUserId ? { impersonatedByUserId: String(session.impersonatedByUserId) } : {}),
      ...(session.impersonatedByEmail ? { impersonatedByEmail: session.impersonatedByEmail } : {})
    };

    const reqPath = req.originalUrl.split("?")[0];
    if (
      req.auth.impersonatedByUserId &&
      IMPERSONATION_BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix))
    ) {
      void recordAuditEvent({
        institutionId: req.auth.institutionId,
        actorUserId: req.auth.impersonatedByUserId,
        actorRoles: ["administrator"],
        action: "security.impersonation_sensitive_action_denied",
        resourceType: "endpoint",
        resourceId: reqPath,
        outcome: "denied",
        metadata: {
          method: req.method,
          effectiveUserId: req.auth.userId,
          effectiveRoles: req.auth.roles
        }
      });
      next(
        new AppError(
          403,
          "IMPERSONATION_RESTRICTED",
          "Return to Administrator before accessing passwords, MFA settings, or active sessions."
        )
      );
      return;
    }

    if (req.auth.mfaEnrollmentRequired && !MFA_ENROLLMENT_ALLOWED_PATHS.has(reqPath)) {
      next(
        new AppError(
          403,
          "MFA_ENROLLMENT_REQUIRED",
          "Administrator accounts must enable authenticator MFA before accessing academic records."
        )
      );
      return;
    }

    if (!SAFE_METHODS.has(req.method)) {
      const headerToken = req.headers[CSRF_HEADER_NAME];
      if (
        typeof headerToken !== "string" ||
        !headerToken ||
        !safeEqualStrings(headerToken, session.csrfToken)
      ) {
        void recordAuditEvent({
          institutionId: req.auth.institutionId,
          actorUserId: req.auth.userId,
          actorRoles: req.auth.roles,
          action: "security.csrf_token_rejected",
          resourceType: "session",
          resourceId: req.auth.sessionId,
          outcome: "denied",
          metadata: { method: req.method, path: req.originalUrl }
        });
        next(new AppError(403, "CSRF_TOKEN_INVALID", "Missing or invalid CSRF token."));
        return;
      }
    }

    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Protects state-changing cookie-authenticated requests against CSRF via:
 * 1) Origin validation (when Origin header is sent and allowedOrigin is set)
 * 2) Constant-time comparison of `X-CSRF-Token` against the session's token
 */
export function createCsrfGuard(allowedOrigin?: string): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const origin = req.headers.origin;
    if (origin && allowedOrigin && origin !== allowedOrigin) {
      void recordAuditEvent({
        institutionId: req.auth?.institutionId,
        actorUserId: req.auth?.userId,
        actorRoles: req.auth?.roles ?? [],
        action: "security.csrf_origin_rejected",
        resourceType: "session",
        resourceId: req.auth?.sessionId,
        outcome: "denied",
        metadata: { method: req.method, path: req.originalUrl }
      });
      next(new AppError(403, "CSRF_ORIGIN_INVALID", "Cross-origin request rejected."));
      return;
    }

    if (req.auth) {
      const headerToken = req.headers[CSRF_HEADER_NAME];
      if (
        typeof headerToken !== "string" ||
        !headerToken ||
        !safeEqualStrings(headerToken, req.auth.csrfToken)
      ) {
        void recordAuditEvent({
          institutionId: req.auth.institutionId,
          actorUserId: req.auth.userId,
          actorRoles: req.auth.roles,
          action: "security.csrf_token_rejected",
          resourceType: "session",
          resourceId: req.auth.sessionId,
          outcome: "denied",
          metadata: { method: req.method, path: req.originalUrl }
        });
        next(new AppError(403, "CSRF_TOKEN_INVALID", "Missing or invalid CSRF token."));
        return;
      }
    }

    next();
  };
}

/**
 * Deny-by-default permission gate backed by centralized ROLE_PERMISSIONS.
 */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }
    if (!hasPermission(req.auth.roles, permission)) {
      void recordAuditEvent({
        institutionId: req.auth.institutionId,
        actorUserId: req.auth.userId,
        actorRoles: req.auth.roles,
        action: "authorization.denied",
        resourceType: "permission",
        resourceId: permission,
        outcome: "denied",
        metadata: { method: req.method, path: req.originalUrl }
      });
      next(new AppError(403, "FORBIDDEN", "You do not have permission to perform this action."));
      return;
    }
    next();
  };
}

/**
 * Shared MongoDB-backed rate limiter safe across multiple serverless instances.
 */
export function createMongoRateLimiter(options: {
  prefix: string;
  windowMs: number;
  max: number;
}): RequestHandler {
  return async (req, res, next) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || "unknown";
      const windowBucket = Math.floor(Date.now() / options.windowMs);
      const key = `${options.prefix}:${ip}:${windowBucket}`;
      const resetAt = new Date((windowBucket + 1) * options.windowMs);

      const doc = await RateLimitBucketModel.findOneAndUpdate(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { resetAt } },
        { upsert: true, returnDocument: "after" }
      ).lean();

      const remaining = Math.max(0, options.max - (doc?.count ?? 1));
      res.setHeader("X-RateLimit-Limit", String(options.max));
      res.setHeader("X-RateLimit-Remaining", String(remaining));

      if ((doc?.count ?? 1) > options.max) {
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
        res.setHeader("Retry-After", String(retryAfterSeconds));
        next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later."));
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
