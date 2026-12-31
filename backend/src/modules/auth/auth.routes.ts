import type { RequestHandler } from "express";
import { Router } from "express";
import { z } from "zod";
import {
  CSRF_COOKIE_NAME,
  RESET_TOKEN_TTL_MS,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS
} from "../../config/rbac.js";
import {
  createMongoRateLimiter,
  clearAuthCookies,
  getCookieOptions,
  isAdminMfaMandatory,
  isAuthorizedDemoSwitcherAdminEmail,
  requireAuth,
  requirePermission
} from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import {
  InstitutionModel,
  PasswordResetTokenModel,
  SessionModel,
  UserModel
} from "../core/models.js";
import { MfaFactorModel } from "../operations/models.js";
import {
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  needsPasswordRehash,
  verifyPassword
} from "../../utilities/crypto.js";
import {
  buildOtpAuthUri,
  findMatchingTotpStep,
  generateBase32Secret,
  generateRecoveryCodes,
  normalizeRecoveryCode
} from "../../utilities/totp.js";
import { AppError } from "../../utilities/errors.js";

const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(128, "Password must be 128 characters or fewer.");

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160).toLowerCase(),
  password: z.string().min(1, "Enter your password.").max(128),
  mfaCode: z.string().trim().max(32).optional()
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema
});

const completeResetSchema = z.object({
  token: z.string().trim().min(20).max(200),
  newPassword: passwordSchema
});

// Precomputed dummy hash mitigates timing-based user enumeration on unknown emails
let cachedDummyHash: string | null = null;
async function getDummyHash(): Promise<string> {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword("dummy-timing-guard-value-never-used");
  }
  return cachedDummyHash;
}

export function createAuthRouter(options: {
  isProduction: boolean;
  enableRateLimit?: boolean;
  csrfGuard?: RequestHandler;
}): Router {
  const router = Router();
  const csrfCheck: RequestHandler = options.csrfGuard ?? ((_req, _res, next) => next());
  const authLimiter =
    options.enableRateLimit === false
      ? (_req: unknown, _res: unknown, next: () => void) => next()
      : createMongoRateLimiter({ prefix: "auth", windowMs: 15 * 60_000, max: 20 });

  router.post("/login", authLimiter, validateBody(loginSchema), async (req, res, next) => {
    try {
      const { email, password, mfaCode } = req.body as z.infer<typeof loginSchema>;
      const matchedUsers = await UserModel.find({ email }).select("+passwordHash").lean();
      // If an unverified sandbox email ever precedes a genuine invited account with the same email,
      // strictly resolve the genuine (non-sandbox) account so sandboxes can never shadow real logins.
      let user = matchedUsers[0] ?? null;
      if (matchedUsers.length > 1) {
        const insts = await InstitutionModel.find({
          _id: { $in: matchedUsers.map((m) => m.institutionId) }
        })
          .select("_id isSandbox")
          .lean();
        const nonSandboxIds = new Set(insts.filter((i) => !i.isSandbox).map((i) => String(i._id)));
        user = matchedUsers.find((m) => nonSandboxIds.has(String(m.institutionId))) ?? matchedUsers[0];
      }

      const passwordMatches = user
        ? await verifyPassword(password, user.passwordHash)
        : await verifyPassword(password, await getDummyHash());

      if (!user || !passwordMatches || user.status !== "active") {
        void recordAuditEvent({
          institutionId: user ? String(user.institutionId) : undefined,
          actorUserId: user ? String(user._id) : undefined,
          actorRoles: user?.roles ?? [],
          action: "auth.login_failed",
          resourceType: "user",
          resourceId: user ? String(user._id) : undefined,
          outcome: "denied",
          metadata: { reason: !user ? "unknown" : user.status !== "active" ? "inactive" : "invalid_credentials" }
        });
        next(new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password."));
        return;
      }

      // Enforce TOTP MFA when enabled on this account (AES-256-GCM at rest + atomic replay/recovery protection)
      const mfa = await MfaFactorModel.findOne({ userId: user._id, enabled: true })
        .select("+secretCiphertext +secretBase32 +recoveryCodeHashes")
        .lean();
      if (mfa) {
        if (!mfaCode) {
          next(new AppError(401, "MFA_REQUIRED", "Enter your 6-digit authenticator code or a recovery code."));
          return;
        }
        const rawSecret = mfa.secretCiphertext
          ? decryptSecret(mfa.secretCiphertext)
          : mfa.secretBase32 ?? "";
        const matchedStep = rawSecret ? findMatchingTotpStep(rawSecret, mfaCode) : null;
        let mfaAccepted = false;

        if (matchedStep !== null) {
          // Atomic replay prevention: reject codes from any time step <= lastUsedStep
          const replayGuard = await MfaFactorModel.findOneAndUpdate(
            {
              _id: mfa._id,
              $or: [
                { lastUsedStep: { $exists: false } },
                { lastUsedStep: null },
                { lastUsedStep: { $lt: matchedStep } }
              ]
            },
            {
              $set: {
                lastUsedStep: matchedStep,
                ...(mfa.secretCiphertext ? {} : { secretCiphertext: encryptSecret(rawSecret) })
              },
              ...(mfa.secretCiphertext ? {} : { $unset: { secretBase32: "" } })
            },
            { returnDocument: "after" }
          ).lean();
          if (replayGuard) {
            mfaAccepted = true;
          }
        } else {
          // Atomic single-use recovery code consumption prevents concurrent double-spend
          const candidateHash = hashOpaqueToken(normalizeRecoveryCode(mfaCode));
          const pulled = await MfaFactorModel.updateOne(
            { _id: mfa._id, recoveryCodeHashes: candidateHash },
            { $pull: { recoveryCodeHashes: candidateHash } }
          );
          if (pulled.modifiedCount === 1) {
            mfaAccepted = true;
            void recordAuditEvent({
              institutionId: String(user.institutionId),
              actorUserId: String(user._id),
              actorRoles: user.roles,
              action: "auth.mfa_recovery_code_used",
              resourceType: "user",
              resourceId: String(user._id),
              outcome: "success"
            });
          }
        }

        if (!mfaAccepted) {
          void recordAuditEvent({
            institutionId: String(user.institutionId),
            actorUserId: String(user._id),
            actorRoles: user.roles,
            action: "auth.mfa_failed",
            resourceType: "user",
            resourceId: String(user._id),
            outcome: "denied"
          });
          next(new AppError(401, "MFA_INVALID", "Invalid, expired, or already-used verification code."));
          return;
        }
      }

      // Mandatory administrator MFA policy (active in production or REQUIRE_ADMIN_MFA=true)
      const institution = await InstitutionModel.findById(user.institutionId).lean();
      if (institution?.isSandbox && institution.sandboxExpiresAt && institution.sandboxExpiresAt <= new Date()) {
        next(new AppError(403, "SANDBOX_EXPIRED", "This sample workspace has expired. Create a new sample workspace to continue exploring."));
        return;
      }

      // Mandatory admin MFA enforced strictly on genuine institutions & DEMO-ACADEMY;
      // ephemeral self-service sandbox workspaces hold synthetic expiring records only.
      const mfaEnrollmentRequired =
        user.roles.includes("administrator") && !mfa && isAdminMfaMandatory() && !institution?.isSandbox;

      // Transparent backward-compatible rehash to OWASP scrypt parameters (N=65536, r=8, p=2)
      if (needsPasswordRehash(user.passwordHash)) {
        const upgradedHash = await hashPassword(password);
        await UserModel.updateOne(
          { _id: user._id },
          { $set: { passwordHash: upgradedHash } }
        );
      }

      const rawSessionToken = generateOpaqueToken(32);
      const tokenHash = hashOpaqueToken(rawSessionToken);
      const csrfToken = generateOpaqueToken(24);
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

      const session = await SessionModel.create({
        userId: user._id,
        institutionId: user.institutionId,
        tokenHash,
        csrfToken,
        userAgent: (req.headers["user-agent"] || "").slice(0, 240),
        mfaEnrollmentRequired,
        expiresAt
      });

      await UserModel.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

      res.cookie(SESSION_COOKIE_NAME, rawSessionToken, getCookieOptions(SESSION_TTL_MS, true, options.isProduction));
      res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions(SESSION_TTL_MS, false, options.isProduction));

      void recordAuditEvent({
        institutionId: String(user.institutionId),
        actorUserId: String(user._id),
        actorRoles: user.roles,
        action: "auth.login_succeeded",
        resourceType: "session",
        resourceId: String(session._id),
        outcome: "success"
      });

      const canSwitchDemoRoles = Boolean(
        institution?.isSandbox ||
          (institution?.code === "DEMO-ACADEMY" &&
            !institution.isSandbox &&
            user.roles.includes("administrator") &&
            isAuthorizedDemoSwitcherAdminEmail(user.email) &&
            !mfaEnrollmentRequired)
      );

      res.json({
        user: {
          id: String(user._id),
          institutionId: String(user.institutionId),
          email: user.email,
          fullName: user.fullName,
          roles: user.roles,
          mustChangePassword: Boolean(user.mustChangePassword),
          mfaEnrollmentRequired,
          canSwitchDemoRoles,
          impersonatedBy: null
        },
        institution: institution
          ? {
              id: String(institution._id),
              name: institution.name,
              code: institution.code,
              type: institution.type,
              timezone: institution.timezone,
              requireAdultGuardianConsent: institution.requireAdultGuardianConsent,
              isSandbox: Boolean(institution.isSandbox),
              sandboxExpiresAt: institution.sandboxExpiresAt?.toISOString() ?? null
            }
          : null,
        csrfToken,
        expiresAt: expiresAt.toISOString()
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", async (req, res, next) => {
    try {
      const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
      if (rawToken && typeof rawToken === "string") {
        const session = await SessionModel.findOneAndUpdate(
          { tokenHash: hashOpaqueToken(rawToken), revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } }
        ).lean();
        if (session) {
          void recordAuditEvent({
            institutionId: String(session.institutionId),
            actorUserId: String(session.userId),
            actorRoles: [],
            action: "auth.logout",
            resourceType: "session",
            resourceId: String(session._id),
            outcome: "success"
          });
        }
      }
      clearAuthCookies(res, options.isProduction);
      res.json({ message: "Signed out successfully." });
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", requireAuth, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const institution = await InstitutionModel.findById(auth.institutionId).lean();
      const canSwitchDemoRoles = Boolean(
        institution?.isSandbox ||
          (institution?.code === "DEMO-ACADEMY" &&
            !institution.isSandbox &&
            !auth.mfaEnrollmentRequired &&
            ((auth.roles.includes("administrator") && isAuthorizedDemoSwitcherAdminEmail(auth.email)) ||
              (auth.impersonatedByUserId &&
                auth.impersonatedByEmail &&
                isAuthorizedDemoSwitcherAdminEmail(auth.impersonatedByEmail))))
      );
      res.json({
        user: {
          id: auth.userId,
          institutionId: auth.institutionId,
          email: auth.email,
          fullName: auth.fullName,
          roles: auth.roles,
          mustChangePassword: auth.mustChangePassword,
          mfaEnrollmentRequired: auth.mfaEnrollmentRequired,
          canSwitchDemoRoles,
          impersonatedBy:
            auth.impersonatedByUserId && auth.impersonatedByEmail
              ? { email: auth.impersonatedByEmail }
              : null
        },
        institution: institution
          ? {
              id: String(institution._id),
              name: institution.name,
              code: institution.code,
              type: institution.type,
              timezone: institution.timezone,
              requireAdultGuardianConsent: institution.requireAdultGuardianConsent,
              isSandbox: Boolean(institution.isSandbox),
              sandboxExpiresAt: institution.sandboxExpiresAt?.toISOString() ?? null
            }
          : null,
        csrfToken: auth.csrfToken
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/change-password", requireAuth, csrfCheck, validateBody(changePasswordSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
      const user = await UserModel.findById(auth.userId).select("+passwordHash").lean();

      if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
        next(new AppError(400, "CURRENT_PASSWORD_INVALID", "Current password is incorrect."));
        return;
      }

      const newHash = await hashPassword(newPassword);
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            passwordHash: newHash,
            mustChangePassword: false,
            passwordChangedAt: new Date()
          }
        }
      );

      // Revoke all other sessions for this user upon password change
      await SessionModel.updateMany(
        { userId: user._id, _id: { $ne: auth.sessionId }, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "auth.password_changed",
        resourceType: "user",
        resourceId: auth.userId,
        outcome: "success"
      });

      res.json({ message: "Password updated. Other active sessions have been revoked." });
    } catch (err) {
      next(err);
    }
  });

  router.post("/revoke-sessions", requireAuth, csrfCheck, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const result = await SessionModel.updateMany(
        { userId: auth.userId, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );

      clearAuthCookies(res, options.isProduction);

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "auth.sessions_revoked",
        resourceType: "user",
        resourceId: auth.userId,
        outcome: "success",
        metadata: { revokedCount: result.modifiedCount }
      });

      res.json({ message: "All active sessions revoked.", revokedCount: result.modifiedCount });
    } catch (err) {
      next(err);
    }
  });

  /**
   * Administrator-assisted password reset token issuance.
   * No fake email delivery: returns the single-use token ONCE over HTTPS for
   * delivery via an authorized private channel. Never logged.
   */
  router.post(
    "/admin/reset-token/:userId",
    requireAuth,
    csrfCheck,
    requirePermission("users:manage"),
    validateObjectIdParam("userId"),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const targetId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
        const target = await UserModel.findOne({
          _id: targetId,
          institutionId: auth.institutionId
        }).lean();

        if (!target) {
          next(new AppError(404, "USER_NOT_FOUND", "User not found in this institution."));
          return;
        }

        // Invalidate previous unused reset tokens for this user
        await PasswordResetTokenModel.updateMany(
          { userId: target._id, usedAt: { $exists: false } },
          { $set: { usedAt: new Date() } }
        );

        const rawToken = generateOpaqueToken(32);
        const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

        await PasswordResetTokenModel.create({
          userId: target._id,
          institutionId: target.institutionId,
          issuedByUserId: auth.userId,
          tokenHash: hashOpaqueToken(rawToken),
          expiresAt
        });

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "auth.reset_token_issued",
          resourceType: "user",
          resourceId: String(target._id),
          outcome: "success"
        });

        res.status(201).json({
          resetToken: rawToken,
          expiresAt: expiresAt.toISOString(),
          deliveryNotice:
            "Single-use token shown once. Email delivery is intentionally disabled; deliver via an authorized private channel."
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/reset-password",
    authLimiter,
    validateBody(completeResetSchema),
    async (req, res, next) => {
      try {
        const { token, newPassword } = req.body as z.infer<typeof completeResetSchema>;
        const tokenHash = hashOpaqueToken(token);

        // Atomic single-use claim prevents concurrent replay
        const resetRecord = await PasswordResetTokenModel.findOneAndUpdate(
          { tokenHash, usedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
          { $set: { usedAt: new Date() } },
          { returnDocument: "after" }
        ).lean();

        if (!resetRecord) {
          next(new AppError(400, "RESET_TOKEN_INVALID", "Reset token is invalid or has expired."));
          return;
        }

        const newHash = await hashPassword(newPassword);
        await UserModel.updateOne(
          { _id: resetRecord.userId },
          {
            $set: {
              passwordHash: newHash,
              mustChangePassword: false,
              passwordChangedAt: new Date()
            }
          }
        );

        // Revoke every existing session on reset
        await SessionModel.updateMany(
          { userId: resetRecord.userId, revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } }
        );

        void recordAuditEvent({
          institutionId: String(resetRecord.institutionId),
          actorUserId: String(resetRecord.userId),
          actorRoles: [],
          action: "auth.password_reset_completed",
          resourceType: "user",
          resourceId: String(resetRecord.userId),
          outcome: "success"
        });

        clearAuthCookies(res, options.isProduction);
        res.json({ message: "Password has been reset. Please sign in with your new password." });
      } catch (err) {
        next(err);
      }
    }
  );

  // TOTP Multi-Factor Authentication (AES-256-GCM at rest, replay protection, mandatory admin policy)
  router.get("/mfa/status", requireAuth, async (req, res, next) => {
    try {
      const factor = await MfaFactorModel.findOne({ userId: req.auth!.userId }).lean();
      res.json({
        enabled: Boolean(factor?.enabled),
        verifiedAt: factor?.verifiedAt ?? null,
        mandatory: req.auth!.roles.includes("administrator") && isAdminMfaMandatory(),
        enrollmentRequired: req.auth!.mfaEnrollmentRequired
      });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/mfa/setup",
    requireAuth,
    csrfCheck,
    authLimiter,
    validateBody(z.object({ currentPassword: z.string().min(1).optional() }).optional()),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const existing = await MfaFactorModel.findOne({ userId: auth.userId }).lean();
        if (existing?.enabled) {
          const currentPassword = req.body?.currentPassword as string | undefined;
          const user = await UserModel.findById(auth.userId).select("+passwordHash").lean();
          if (!currentPassword || !user || !(await verifyPassword(currentPassword, user.passwordHash))) {
            next(new AppError(403, "REAUTH_REQUIRED", "Enter your current password to rotate an active authenticator."));
            return;
          }
        }
        const secretBase32 = generateBase32Secret(20);
        const secretCiphertext = encryptSecret(secretBase32);
        await MfaFactorModel.findOneAndUpdate(
          { userId: auth.userId },
          {
            $set: {
              institutionId: auth.institutionId,
              secretCiphertext,
              enabled: false,
              recoveryCodeHashes: []
            },
            $unset: { secretBase32: "", lastUsedStep: "" }
          },
          { upsert: true, returnDocument: "after" }
        );
        res.json({
          secret: secretBase32,
          otpauthUri: buildOtpAuthUri({ secret: secretBase32, email: auth.email })
        });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/mfa/confirm",
    requireAuth,
    csrfCheck,
    authLimiter,
    validateBody(z.object({ code: z.string().trim().length(6) })),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const factor = await MfaFactorModel.findOne({ userId: auth.userId })
          .select("+secretCiphertext +secretBase32")
          .lean();
        const rawSecret = factor?.secretCiphertext
          ? decryptSecret(factor.secretCiphertext)
          : factor?.secretBase32 ?? "";
        const matchedStep = rawSecret ? findMatchingTotpStep(rawSecret, req.body.code) : null;
        if (!factor || matchedStep === null) {
          next(new AppError(400, "MFA_INVALID", "Authenticator code did not verify. Check device time and retry."));
          return;
        }
        const recoveryCodes = generateRecoveryCodes(8);
        const recoveryCodeHashes = recoveryCodes.map((c) => hashOpaqueToken(normalizeRecoveryCode(c)));
        await MfaFactorModel.updateOne(
          { _id: factor._id },
          {
            $set: {
              enabled: true,
              verifiedAt: new Date(),
              lastUsedStep: matchedStep,
              secretCiphertext: encryptSecret(rawSecret),
              recoveryCodeHashes
            },
            $unset: { secretBase32: "" }
          }
        );
        // Clear enrollment restriction on current session and revoke other sessions
        await SessionModel.updateOne(
          { _id: auth.sessionId },
          { $set: { mfaEnrollmentRequired: false } }
        );
        await SessionModel.updateMany(
          { userId: auth.userId, _id: { $ne: auth.sessionId }, revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } }
        );
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "auth.mfa_enabled",
          resourceType: "user",
          resourceId: auth.userId,
          outcome: "success"
        });
        res.json({ enabled: true, enrollmentRequired: false, recoveryCodes });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/mfa/disable",
    requireAuth,
    csrfCheck,
    authLimiter,
    validateBody(z.object({ currentPassword: z.string().min(1) })),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        if (auth.roles.includes("administrator") && isAdminMfaMandatory()) {
          next(
            new AppError(
              403,
              "MFA_MANDATORY",
              "Administrator accounts cannot disable MFA while mandatory MFA policy is active. Rotate the factor instead."
            )
          );
          return;
        }
        const user = await UserModel.findById(auth.userId).select("+passwordHash").lean();
        if (!user || !(await verifyPassword(req.body.currentPassword, user.passwordHash))) {
          next(new AppError(400, "CURRENT_PASSWORD_INVALID", "Current password is incorrect."));
          return;
        }
        await MfaFactorModel.deleteOne({ userId: auth.userId });
        await SessionModel.updateMany(
          { userId: auth.userId, _id: { $ne: auth.sessionId }, revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } }
        );
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "auth.mfa_disabled",
          resourceType: "user",
          resourceId: auth.userId,
          outcome: "success"
        });
        res.json({ enabled: false });
      } catch (err) {
        next(err);
      }
    }
  );

  // Active session listing & revocation (never exposes token hashes or raw tokens)
  router.get("/sessions", requireAuth, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const now = new Date();
      const sessions = await SessionModel.find({
        userId: auth.userId,
        institutionId: auth.institutionId,
        revokedAt: { $exists: false },
        expiresAt: { $gt: now }
      })
        .select("_id userAgent createdAt expiresAt")
        .sort({ createdAt: -1 })
        .limit(25)
        .lean();

      res.json({
        data: sessions.map((s) => ({
          id: String(s._id),
          userAgent: s.userAgent || "Browser session",
          createdAt: s.createdAt,
          expiresAt: s.expiresAt,
          isCurrent: String(s._id) === auth.sessionId
        }))
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    "/sessions/:id",
    requireAuth,
    csrfCheck,
    validateObjectIdParam("id"),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const targetId = Array.isArray(req.params.id) ? req.params.id[0] ?? "" : req.params.id ?? "";
        const updated = await SessionModel.findOneAndUpdate(
          {
            _id: targetId,
            userId: auth.userId,
            institutionId: auth.institutionId,
            revokedAt: { $exists: false }
          },
          { $set: { revokedAt: new Date() } },
          { returnDocument: "after" }
        ).lean();

        if (!updated) {
          next(new AppError(404, "SESSION_NOT_FOUND", "Active session not found."));
          return;
        }

        const revokedCurrent = String(updated._id) === auth.sessionId;
        if (revokedCurrent) {
          clearAuthCookies(res, options.isProduction);
        }

        await recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "auth.session_revoked",
          resourceType: "session",
          resourceId: String(updated._id),
          outcome: "success",
          metadata: { revokedCurrent }
        });

        res.json({ revoked: true, revokedCurrent });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/sessions/revoke-others", requireAuth, csrfCheck, async (req, res, next) => {
    try {
      const auth = req.auth!;
      const result = await SessionModel.updateMany(
        {
          userId: auth.userId,
          institutionId: auth.institutionId,
          _id: { $ne: auth.sessionId },
          revokedAt: { $exists: false }
        },
        { $set: { revokedAt: new Date() } }
      );

      await recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "auth.other_sessions_revoked",
        resourceType: "session",
        outcome: "success",
        metadata: { count: result.modifiedCount }
      });

      res.json({ revokedCount: result.modifiedCount });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
