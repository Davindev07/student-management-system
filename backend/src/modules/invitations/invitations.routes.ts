import { Router } from "express";
import { z } from "zod";
import { PLATFORM_ROLES } from "../../config/rbac.js";
import {
  createMongoRateLimiter,
  requireAuth,
  requirePermission
} from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword
} from "../../utilities/crypto.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { InstitutionModel, InvitationModel, UserModel } from "../core/models.js";

const createInvitationSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160).toLowerCase(),
  fullName: z.string().trim().min(2, "Enter a full name.").max(120),
  roles: z.array(z.enum(PLATFORM_ROLES)).min(1, "Assign at least one role.").max(3),
  expiresInHours: z.coerce.number().int().min(1).max(168).default(72)
});

const acceptInvitationSchema = z.object({
  token: z.string().trim().min(32, "Enter the complete invitation token.").max(200),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(128, "Password must be 128 characters or fewer."),
  fullName: z.string().trim().min(2).max(120).optional()
});

function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getStatus(inv: { acceptedAt?: Date; revokedAt?: Date; expiresAt: Date }): "accepted" | "revoked" | "expired" | "pending" {
  if (inv.acceptedAt) return "accepted";
  if (inv.revokedAt) return "revoked";
  if (inv.expiresAt.getTime() <= Date.now()) return "expired";
  return "pending";
}

function sanitizeInvitation(inv: {
  _id: unknown;
  email: string;
  fullName: string;
  roles: string[];
  expiresAt: Date;
  acceptedAt?: Date;
  revokedAt?: Date;
  createdAt: Date;
}) {
  return {
    _id: String(inv._id),
    email: inv.email,
    fullName: inv.fullName,
    roles: inv.roles,
    status: getStatus(inv),
    expiresAt: inv.expiresAt,
    acceptedAt: inv.acceptedAt ?? null,
    revokedAt: inv.revokedAt ?? null,
    createdAt: inv.createdAt
  };
}

/**
 * Institution-controlled single-use invitation management & redemption.
 *
 * Security invariants:
 * - Zero public administrator registration: institution, email, and roles are derived
 *   exclusively from the server-side invitation record.
 * - Stores SHA-256 token hashes only; raw token is returned once on creation/regeneration.
 * - Atomic consumption (`findOneAndUpdate`) prevents concurrent replay attacks.
 * - No email delivery service required; admin shares invite link privately.
 */
export function createInvitationsRouter(options?: { enableRateLimit?: boolean }): Router {
  const router = Router();
  const acceptLimiter =
    options?.enableRateLimit === false
      ? (_req: unknown, _res: unknown, next: () => void) => next()
      : createMongoRateLimiter({ prefix: "invite_accept", windowMs: 15 * 60_000, max: 15 });

  // Public redemption endpoint (rate-limited, atomic single-use, server-derived role/institution)
  router.post(
    "/accept",
    acceptLimiter,
    validateBody(acceptInvitationSchema),
    async (req, res, next) => {
      try {
        const { token, password, fullName } = req.body as z.infer<typeof acceptInvitationSchema>;
        const tokenHash = hashOpaqueToken(token);
        const now = new Date();

        const consumed = await InvitationModel.findOneAndUpdate(
          {
            tokenHash,
            acceptedAt: { $exists: false },
            revokedAt: { $exists: false },
            expiresAt: { $gt: now }
          },
          { $set: { acceptedAt: now } },
          { returnDocument: "after" }
        ).lean();

        if (!consumed) {
          await recordAuditEvent({
            actorRoles: [],
            action: "invitation.accept_failed",
            resourceType: "invitation",
            outcome: "denied",
            metadata: { reason: "invalid_or_expired_token" }
          });
          next(
            new AppError(
              400,
              "INVALID_INVITATION",
              "This invitation link is invalid, expired, revoked, or has already been used."
            )
          );
          return;
        }

        const existingUser = await UserModel.findOne({
          institutionId: consumed.institutionId,
          email: consumed.email
        }).lean();

        if (existingUser) {
          await recordAuditEvent({
            institutionId: String(consumed.institutionId),
            actorRoles: [],
            action: "invitation.accept_conflict",
            resourceType: "invitation",
            resourceId: String(consumed._id),
            outcome: "denied"
          });
          next(
            new AppError(
              409,
              "ACCOUNT_EXISTS",
              "An account for this invitation already exists. Sign in or request password recovery."
            )
          );
          return;
        }

        const passwordHash = await hashPassword(password);
        const user = await UserModel.create({
          institutionId: consumed.institutionId,
          email: consumed.email,
          fullName: fullName?.trim() || consumed.fullName,
          passwordHash,
          roles: consumed.roles,
          status: "active",
          mustChangePassword: false
        });

        await InvitationModel.updateOne(
          { _id: consumed._id },
          { $set: { acceptedUserId: user._id } }
        );

        const institution = await InstitutionModel.findById(consumed.institutionId)
          .select("name code type")
          .lean();

        await recordAuditEvent({
          institutionId: String(consumed.institutionId),
          actorUserId: String(user._id),
          actorRoles: user.roles,
          action: "invitation.accepted",
          resourceType: "invitation",
          resourceId: String(consumed._id),
          outcome: "success",
          metadata: { roles: user.roles }
        });

        res.status(201).json({
          status: "ACCOUNT_CREATED",
          email: user.email,
          fullName: user.fullName,
          roles: user.roles,
          institution: institution
            ? { name: institution.name, code: institution.code, type: institution.type }
            : null,
          mfaRecommended: user.roles.includes("administrator")
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Admin-only invitation management routes
  router.use(requireAuth, requirePermission("users:manage"));

  router.get("/", async (req, res, next) => {
    try {
      const items = await InvitationModel.find({
        institutionId: req.auth!.institutionId
      })
        .select("-tokenHash")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      res.json({ data: items.map((item) => sanitizeInvitation(item)) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createInvitationSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createInvitationSchema>;

      const existingUser = await UserModel.findOne({
        institutionId: auth.institutionId,
        email: body.email
      }).lean();
      if (existingUser) {
        next(new AppError(409, "USER_EXISTS", "An account with this email already exists."));
        return;
      }

      const rawToken = generateOpaqueToken();
      const tokenHash = hashOpaqueToken(rawToken);
      const expiresAt = new Date(Date.now() + body.expiresInHours * 3_600_000);

      // Revoke any prior pending invitation for the same email in this institution
      await InvitationModel.updateMany(
        {
          institutionId: auth.institutionId,
          email: body.email,
          acceptedAt: { $exists: false },
          revokedAt: { $exists: false }
        },
        { $set: { revokedAt: new Date() } }
      );

      const created = await InvitationModel.create({
        institutionId: auth.institutionId,
        email: body.email,
        fullName: body.fullName,
        roles: body.roles,
        tokenHash,
        createdByUserId: auth.userId,
        expiresAt
      });

      await recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "invitation.created",
        resourceType: "invitation",
        resourceId: String(created._id),
        outcome: "success",
        metadata: { roles: body.roles, expiresInHours: body.expiresInHours }
      });

      res.status(201).json({
        invitation: sanitizeInvitation(created),
        inviteToken: rawToken,
        expiresAt
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/regenerate", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const id = getParamId(req.params.id);
      const rawToken = generateOpaqueToken();
      const tokenHash = hashOpaqueToken(rawToken);
      const expiresAt = new Date(Date.now() + 72 * 3_600_000);

      const updated = await InvitationModel.findOneAndUpdate(
        {
          _id: id,
          institutionId: auth.institutionId,
          acceptedAt: { $exists: false },
          revokedAt: { $exists: false }
        },
        { $set: { tokenHash, expiresAt } },
        { returnDocument: "after" }
      )
        .select("-tokenHash")
        .lean();

      if (!updated) {
        next(new AppError(404, "INVITATION_NOT_FOUND", "Active invitation not found."));
        return;
      }

      await recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "invitation.regenerated",
        resourceType: "invitation",
        resourceId: String(updated._id),
        outcome: "success"
      });

      res.json({
        invitation: sanitizeInvitation(updated),
        inviteToken: rawToken,
        expiresAt
      });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:id", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const id = getParamId(req.params.id);

      const updated = await InvitationModel.findOneAndUpdate(
        {
          _id: id,
          institutionId: auth.institutionId,
          acceptedAt: { $exists: false },
          revokedAt: { $exists: false }
        },
        { $set: { revokedAt: new Date() } },
        { returnDocument: "after" }
      )
        .select("-tokenHash")
        .lean();

      if (!updated) {
        next(new AppError(404, "INVITATION_NOT_FOUND", "Pending invitation not found."));
        return;
      }

      await recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "invitation.revoked",
        resourceType: "invitation",
        resourceId: String(updated._id),
        outcome: "success"
      });

      res.json({ invitation: sanitizeInvitation(updated) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
