import { randomBytes } from "node:crypto";
import { Router, type RequestHandler } from "express";
import { z } from "zod";
import {
  CSRF_COOKIE_NAME,
  PLATFORM_ROLES,
  SESSION_COOKIE_NAME
} from "../../config/rbac.js";
import {
  clearAuthCookies,
  createMongoRateLimiter,
  getCookieOptions,
  isAdminMfaMandatory,
  isAuthorizedDemoSwitcherAdminEmail,
  requireAuth
} from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { generateOpaqueToken, hashOpaqueToken, hashPassword } from "../../utilities/crypto.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { InstitutionModel, SessionModel, UserModel } from "../core/models.js";
import { MfaFactorModel } from "../operations/models.js";
import {
  SANDBOX_PERSONAS,
  SANDBOX_TTL_DAYS,
  buildPersonaInternalEmail,
  clearSandboxAcademicRecords,
  deleteSandboxInstitution,
  getSandboxMaxActive,
  populateSandboxAcademicData,
  purgeExpiredSandboxes
} from "./sandbox.service.js";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const createSandboxSchema = z.object({
  institutionType: z.enum(["school", "college"]).default("college"),
  workspaceName: z.string().trim().min(2).max(80).optional(),
  fullName: z.string().trim().min(2).max(120).default("Scholia Demo Administrator"),
  email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
  password: z.string().min(12, "Password must be at least 12 characters.").max(128)
});

const switchRoleSchema = z.object({
  role: z.enum(PLATFORM_ROLES)
});

const DEMO_ACADEMY_CANONICAL_EMAILS: Record<string, string> = {
  administrator: "admin@scholia.example",
  principal: "ananya.mehta@scholia.example",
  hod: "rohan.shah@scholia.example",
  teacher: "priya.desai@scholia.example",
  student: "aarav.joshi@scholia.example",
  parent: "rajesh.joshi@scholia.example"
};

export interface SandboxRouterOptions {
  isProduction: boolean;
  enableRateLimit?: boolean;
  csrfGuard?: RequestHandler;
}

export function createSandboxRouter(options: SandboxRouterOptions): Router {
  const router = Router();
  const csrfCheck: RequestHandler = options.csrfGuard ?? ((_req, _res, next) => next());

  const createLimiter =
    options.enableRateLimit === false
      ? (_req: unknown, _res: unknown, next: () => void) => next()
      : createMongoRateLimiter({ prefix: "sandbox-create", windowMs: 60 * 60_000, max: 5 });

  const resetLimiter =
    options.enableRateLimit === false
      ? (_req: unknown, _res: unknown, next: () => void) => next()
      : createMongoRateLimiter({ prefix: "sandbox-reset", windowMs: 60 * 60_000, max: 3 });

  /**
   * POST /api/v1/sandbox/create
   * Self-service isolated sample workspace provisioning (strictly synthetic, 7-day TTL, bounded capacity).
   * Never touches or exposes MAIN, DEMO-ACADEMY, or any genuine institution.
   */
  router.post("/create", createLimiter, csrfCheck, validateBody(createSandboxSchema), async (req, res, next) => {
    let createdInstitutionId: string | null = null;
    try {
      const body = req.body as z.infer<typeof createSandboxSchema>;

      // Opportunistically purge expired sandboxes before counting active capacity
      await purgeExpiredSandboxes(10);

      // Check global active sandbox capacity (Atlas M0 zero-cost protection)
      const maxActive = getSandboxMaxActive();
      const activeCount = await InstitutionModel.countDocuments({ isSandbox: true, status: "active" });
      if (activeCount >= maxActive) {
        next(
          new AppError(
            503,
            "SANDBOX_CAPACITY_REACHED",
            "Sample workspace capacity is currently full. Try the instant browser-local demo at /demo or check back shortly."
          )
        );
        return;
      }

      // Global email collision guard (never reveals account existence details)
      const existingEmail = await UserModel.findOne({ email: body.email }).select("_id").lean();
      if (existingEmail) {
        next(
          new AppError(
            409,
            "EMAIL_UNAVAILABLE",
            "This email address is already associated with a workspace. Please sign in or use a different email."
          )
        );
        return;
      }

      // Create strictly isolated sandbox institution
      const slug = randomBytes(4).toString("hex");
      const code = `SBX-${slug.toUpperCase()}`;
      const expiresAt = new Date(Date.now() + SANDBOX_TTL_DAYS * 24 * 60 * 60_000);
      const displayName = body.workspaceName
        ? `${body.workspaceName} (Sample · Synthetic)`
        : body.institutionType === "school"
          ? "Sample School Workspace (Synthetic)"
          : "Sample College Workspace (Synthetic)";

      const institution = await InstitutionModel.create({
        name: displayName,
        code,
        type: body.institutionType,
        timezone: "Asia/Kolkata",
        requireAdultGuardianConsent: true,
        isSandbox: true,
        sandboxExpiresAt: expiresAt,
        sandboxOwnerEmail: body.email,
        status: "active"
      });
      createdInstitutionId = String(institution._id);

      const adminPasswordHash = await hashPassword(body.password);
      const personaPasswordHash = await hashPassword(randomBytes(24).toString("base64url"));

      const createdUsers = new Map<string, { _id: typeof institution._id; email: string; fullName: string; roles: typeof PLATFORM_ROLES[number][] }>();
      for (const persona of SANDBOX_PERSONAS) {
        const isAdmin = persona.role === "administrator";
        const u = await UserModel.create({
          institutionId: institution._id,
          email: isAdmin ? body.email : buildPersonaInternalEmail(persona.internalSlug, slug),
          fullName: isAdmin ? body.fullName : persona.fullName,
          passwordHash: isAdmin ? adminPasswordHash : personaPasswordHash,
          roles: [persona.role],
          status: "active",
          mustChangePassword: false
        });
        createdUsers.set(persona.role, { _id: u._id, email: u.email, fullName: u.fullName, roles: u.roles });
      }

      const adminUser = createdUsers.get("administrator")!;
      await populateSandboxAcademicData({
        institutionId: institution._id,
        institutionType: body.institutionType,
        workspaceSlug: slug,
        adminUserId: adminUser._id,
        principalUserId: createdUsers.get("principal")!._id,
        hodUserId: createdUsers.get("hod")!._id,
        teacherUserId: createdUsers.get("teacher")!._id,
        studentUserId: createdUsers.get("student")!._id,
        parentUserId: createdUsers.get("parent")!._id
      });

      // Sign visitor directly into their isolated sample administrator session
      const rawSessionToken = generateOpaqueToken(32);
      const csrfToken = generateOpaqueToken(24);
      const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);

      await SessionModel.create({
        userId: adminUser._id,
        institutionId: institution._id,
        tokenHash: hashOpaqueToken(rawSessionToken),
        csrfToken,
        userAgent: (req.headers["user-agent"] || "").slice(0, 240),
        mfaEnrollmentRequired: false,
        expiresAt: sessionExpiresAt
      });

      res.cookie(SESSION_COOKIE_NAME, rawSessionToken, getCookieOptions(SESSION_TTL_MS, true, options.isProduction));
      res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(SESSION_TTL_MS, false, options.isProduction));

      res.status(201).json({
        user: {
          id: String(adminUser._id),
          institutionId: String(institution._id),
          email: adminUser.email,
          fullName: adminUser.fullName,
          roles: adminUser.roles,
          mustChangePassword: false,
          mfaEnrollmentRequired: false
        },
        institution: {
          id: String(institution._id),
          name: institution.name,
          code: institution.code,
          type: institution.type,
          timezone: institution.timezone,
          requireAdultGuardianConsent: institution.requireAdultGuardianConsent,
          isSandbox: true,
          sandboxExpiresAt: expiresAt.toISOString()
        },
        csrfToken,
        expiresAt: sessionExpiresAt.toISOString()
      });
    } catch (err) {
      // Atomic cleanup: never leave an incomplete or orphaned sandbox institution behind
      if (createdInstitutionId) {
        await deleteSandboxInstitution(createdInstitutionId).catch(() => {});
      }
      next(err);
    }
  });

  /**
   * POST /api/v1/sandbox/switch-role
   * Server-authorized role persona switch strictly inside EITHER:
   *  (a) the caller's own ephemeral sandbox (isSandbox === true && code starts with "SBX-"), OR
   *  (b) permanent DEMO-ACADEMY strictly for an explicitly authorized MFA-verified demo administrator.
   * Refuses MAIN and every genuine institution with 403 SANDBOX_ONLY.
   * Refuses ordinary non-admin logins inside DEMO-ACADEMY with 403 DEMO_SWITCH_FORBIDDEN.
   */
  router.post("/switch-role", requireAuth, csrfCheck, validateBody(switchRoleSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const { role } = req.body as z.infer<typeof switchRoleSchema>;

      const institution = await InstitutionModel.findById(auth.institutionId).lean();
      if (!institution) {
        next(new AppError(403, "SANDBOX_ONLY", "Role switching is unavailable."));
        return;
      }

      const isEphemeralSandbox = institution.isSandbox === true && institution.code.startsWith("SBX-");
      const isPermanentDemoAcademy = institution.code === "DEMO-ACADEMY" && institution.isSandbox !== true;

      if (!isEphemeralSandbox && !isPermanentDemoAcademy) {
        next(
          new AppError(
            403,
            "SANDBOX_ONLY",
            "Role switching is restricted exclusively to isolated sample and demonstration workspaces."
          )
        );
        return;
      }

      if (isEphemeralSandbox && institution.sandboxExpiresAt && institution.sandboxExpiresAt <= new Date()) {
        next(new AppError(403, "SANDBOX_EXPIRED", "This sample workspace has expired."));
        return;
      }

      let originalAdmin: { _id: typeof institution._id; email: string; fullName: string; roles: typeof PLATFORM_ROLES[number][] } | null = null;
      let returningToAdmin = false;

      if (isPermanentDemoAcademy) {
        const requireMfaNow = isAdminMfaMandatory();
        if (auth.impersonatedByUserId) {
          const [found, hasMfa] = await Promise.all([
            UserModel.findOne({
              _id: auth.impersonatedByUserId,
              institutionId: institution._id,
              roles: "administrator",
              status: "active"
            })
              .select("_id email fullName roles")
              .lean(),
            requireMfaNow
              ? MfaFactorModel.exists({ userId: auth.impersonatedByUserId, institutionId: institution._id, enabled: true })
              : Promise.resolve(true)
          ]);
          if (!found || !isAuthorizedDemoSwitcherAdminEmail(found.email) || !hasMfa) {
            await SessionModel.updateOne(
              { _id: auth.sessionId, institutionId: institution._id },
              { $set: { revokedAt: new Date() } }
            );
            void recordAuditEvent({
              institutionId: String(institution._id),
              actorUserId: auth.impersonatedByUserId,
              actorRoles: auth.roles,
              action: "security.role_switch_denied",
              resourceType: "session",
              resourceId: auth.sessionId,
              outcome: "denied",
              metadata: {
                reason: !found ? "original_admin_invalid" : !hasMfa ? "original_admin_mfa_invalid" : "original_admin_unlisted",
                targetRole: role
              }
            });
            next(new AppError(403, "DEMO_SWITCH_FORBIDDEN", "Administrator role switching is no longer authorized for this session."));
            return;
          }
          originalAdmin = found;
          returningToAdmin = role === "administrator";
        } else {
          if (
            !auth.roles.includes("administrator") ||
            !isAuthorizedDemoSwitcherAdminEmail(auth.email) ||
            auth.mfaEnrollmentRequired
          ) {
            void recordAuditEvent({
              institutionId: String(institution._id),
              actorUserId: auth.userId,
              actorRoles: auth.roles,
              action: "security.role_switch_denied",
              resourceType: "session",
              resourceId: auth.sessionId,
              outcome: "denied",
              metadata: { reason: "unauthorized_actor", targetRole: role }
            });
            next(
              new AppError(
                403,
                "DEMO_SWITCH_FORBIDDEN",
                "Only the authorized MFA-verified Demo Academy administrator can switch roles."
              )
            );
            return;
          }
          const [found, hasMfa] = await Promise.all([
            UserModel.findOne({
              _id: auth.userId,
              institutionId: institution._id,
              roles: "administrator",
              status: "active"
            })
              .select("_id email fullName roles")
              .lean(),
            requireMfaNow
              ? MfaFactorModel.exists({ userId: auth.userId, institutionId: institution._id, enabled: true })
              : Promise.resolve(true)
          ]);
          if (!found || !hasMfa) {
            next(new AppError(403, "DEMO_SWITCH_FORBIDDEN", "Active administrator status and verified MFA are required to switch roles."));
            return;
          }
          originalAdmin = found;
          returningToAdmin = role === "administrator";
        }
      }

      let targetPersona: {
        _id: typeof institution._id;
        email: string;
        fullName: string;
        roles: typeof PLATFORM_ROLES[number][];
      } | null = null;

      if (isPermanentDemoAcademy && returningToAdmin && originalAdmin) {
        targetPersona = originalAdmin;
      } else if (isPermanentDemoAcademy) {
        const preferredEmail = DEMO_ACADEMY_CANONICAL_EMAILS[role];
        if (preferredEmail) {
          targetPersona = await UserModel.findOne({
            institutionId: institution._id,
            email: preferredEmail,
            roles: role,
            status: "active"
          })
            .select("_id email fullName roles")
            .lean();
        }
        if (!targetPersona) {
          targetPersona = await UserModel.findOne({
            institutionId: institution._id,
            roles: role,
            status: "active"
          })
            .sort({ createdAt: 1 })
            .select("_id email fullName roles")
            .lean();
        }
      } else {
        targetPersona = await UserModel.findOne({
          institutionId: institution._id,
          roles: role,
          status: "active"
        })
          .sort({ createdAt: 1 })
          .select("_id email fullName roles")
          .lean();
      }

      if (!targetPersona) {
        next(new AppError(404, "PERSONA_NOT_FOUND", `No active "${role}" account exists in this workspace.`));
        return;
      }

      // Rotate session token cleanly (revoke previous session, issue fresh cookie + CSRF token)
      await SessionModel.updateOne(
        { _id: auth.sessionId, institutionId: institution._id },
        { $set: { revokedAt: new Date() } }
      );

      const rawSessionToken = generateOpaqueToken(32);
      const csrfToken = generateOpaqueToken(24);
      const sessionExpiresAt = new Date(Date.now() + SESSION_TTL_MS);
      const nextImpersonating = Boolean(isPermanentDemoAcademy && originalAdmin && !returningToAdmin);

      const nextSession = await SessionModel.create({
        userId: targetPersona._id,
        institutionId: institution._id,
        tokenHash: hashOpaqueToken(rawSessionToken),
        csrfToken,
        userAgent: (req.headers["user-agent"] || "").slice(0, 240),
        mfaEnrollmentRequired: false,
        ...(nextImpersonating && originalAdmin
          ? { impersonatedByUserId: originalAdmin._id, impersonatedByEmail: originalAdmin.email }
          : {}),
        expiresAt: sessionExpiresAt
      });

      void recordAuditEvent({
        institutionId: String(institution._id),
        actorUserId: isPermanentDemoAcademy && originalAdmin ? String(originalAdmin._id) : auth.userId,
        actorRoles: isPermanentDemoAcademy ? ["administrator"] : auth.roles,
        action: isPermanentDemoAcademy
          ? returningToAdmin
            ? "demo.role_returned_to_admin"
            : "demo.role_switched"
          : "sandbox.role_switched",
        resourceType: "session",
        resourceId: String(nextSession._id),
        outcome: "success",
        metadata: isPermanentDemoAcademy && originalAdmin
          ? {
              originalAdminEmail: originalAdmin.email,
              effectiveUserId: String(targetPersona._id),
              effectiveEmail: targetPersona.email,
              effectiveRole: role,
              institutionCode: institution.code
            }
          : { targetRole: role }
      });

      res.cookie(SESSION_COOKIE_NAME, rawSessionToken, getCookieOptions(SESSION_TTL_MS, true, options.isProduction));
      res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(SESSION_TTL_MS, false, options.isProduction));

      res.json({
        user: {
          id: String(targetPersona._id),
          institutionId: String(institution._id),
          email: targetPersona.email,
          fullName: targetPersona.fullName,
          roles: targetPersona.roles,
          mustChangePassword: false,
          mfaEnrollmentRequired: false,
          canSwitchDemoRoles: true,
          impersonatedBy:
            nextImpersonating && originalAdmin ? { email: originalAdmin.email } : null
        },
        institution: {
          id: String(institution._id),
          name: institution.name,
          code: institution.code,
          type: institution.type,
          timezone: institution.timezone,
          requireAdultGuardianConsent: institution.requireAdultGuardianConsent,
          isSandbox: Boolean(institution.isSandbox),
          sandboxExpiresAt: institution.sandboxExpiresAt?.toISOString() ?? null
        },
        csrfToken,
        expiresAt: sessionExpiresAt.toISOString()
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/v1/sandbox/reset
   * Resets synthetic academic records strictly inside caller's own sandbox workspace.
   */
  router.post("/reset", requireAuth, resetLimiter, csrfCheck, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const institution = await InstitutionModel.findById(auth.institutionId).lean();
      if (!institution || institution.isSandbox !== true || !institution.code.startsWith("SBX-")) {
        next(new AppError(403, "SANDBOX_ONLY", "Workspace reset is restricted to sample sandboxes."));
        return;
      }

      const personaUsers = await UserModel.find({
        institutionId: institution._id,
        status: "active",
        $or: [{ email: institution.sandboxOwnerEmail }, { email: /@sandbox\.scholia\.example$/ }]
      }).lean();

      const byRole = (r: string) => personaUsers.find((u) => u.roles.includes(r as typeof PLATFORM_ROLES[number]));
      const adminU = byRole("administrator");
      const principalU = byRole("principal");
      const hodU = byRole("hod");
      const teacherU = byRole("teacher");
      const studentU = byRole("student");
      const parentU = byRole("parent");
      if (!adminU || !principalU || !hodU || !teacherU || !studentU || !parentU) {
        next(new AppError(409, "SANDBOX_INCOMPLETE", "Sandbox personas are incomplete."));
        return;
      }

      const slug = institution.code.replace(/^SBX-/, "").toLowerCase();
      await clearSandboxAcademicRecords(institution._id);
      await populateSandboxAcademicData({
        institutionId: institution._id,
        institutionType: institution.type,
        workspaceSlug: slug,
        adminUserId: adminU._id,
        principalUserId: principalU._id,
        hodUserId: hodU._id,
        teacherUserId: teacherU._id,
        studentUserId: studentU._id,
        parentUserId: parentU._id
      });

      res.json({ status: "SANDBOX_RESET", institutionCode: institution.code });
    } catch (err) {
      next(err);
    }
  });

  /**
   * DELETE /api/v1/sandbox
   * Deletes caller's own ephemeral sandbox workspace immediately and signs them out.
   */
  router.delete("/", requireAuth, csrfCheck, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const deleted = await deleteSandboxInstitution(auth.institutionId);
      if (!deleted) {
        next(new AppError(403, "SANDBOX_ONLY", "Only isolated sample sandboxes can be deleted here."));
        return;
      }
      clearAuthCookies(res, options.isProduction);
      res.json({ status: "SANDBOX_DELETED" });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
