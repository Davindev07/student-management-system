import { Router } from "express";
import { z } from "zod";
import { PLATFORM_ROLES } from "../../config/rbac.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { hashPassword } from "../../utilities/crypto.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { SessionModel, UserModel } from "../core/models.js";

const createUserSchema = z.object({
  email: z.string().trim().email("Enter a valid email.").max(160).toLowerCase(),
  fullName: z.string().trim().min(2, "Enter a full name.").max(120),
  password: z.string().min(10, "Temporary password must be at least 10 characters.").max(128),
  roles: z.array(z.enum(PLATFORM_ROLES)).min(1, "Assign at least one role.")
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  roles: z.array(z.enum(PLATFORM_ROLES)).min(1).optional(),
  status: z.enum(["active", "inactive"]).optional()
});

function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeUser(user: Record<string, unknown>) {
  return {
    _id: String(user._id),
    institutionId: String(user.institutionId),
    email: user.email,
    fullName: user.fullName,
    roles: user.roles,
    status: user.status,
    mustChangePassword: Boolean(user.mustChangePassword),
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

export function createUsersRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", requirePermission("users:read"), async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const roleFilter = typeof req.query.role === "string" ? req.query.role : "";
      const statusFilter = typeof req.query.status === "string" ? req.query.status : "";

      const filter: Record<string, unknown> = {
        institutionId: req.auth!.institutionId
      };
      if (roleFilter && (PLATFORM_ROLES as readonly string[]).includes(roleFilter)) {
        filter.roles = roleFilter;
      }
      if (statusFilter === "active" || statusFilter === "inactive") {
        filter.status = statusFilter;
      }
      if (search) {
        const re = new RegExp(escapeRegex(search), "i");
        filter.$or = [{ fullName: re }, { email: re }];
      }

      const [items, totalItems] = await Promise.all([
        UserModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        UserModel.countDocuments(filter)
      ]);

      res.json({
        data: items.map((u) => sanitizeUser(u as unknown as Record<string, unknown>)),
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / pageSize))
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/:id",
    requirePermission("users:read"),
    validateObjectIdParam("id"),
    async (req, res, next) => {
      try {
        const user = await UserModel.findOne({
          _id: getParamId(req.params.id),
          institutionId: req.auth!.institutionId
        }).lean();

        if (!user) {
          next(new AppError(404, "USER_NOT_FOUND", "User not found."));
          return;
        }
        res.json(sanitizeUser(user as unknown as Record<string, unknown>));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/",
    requirePermission("users:manage"),
    validateBody(createUserSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof createUserSchema>;
        const existing = await UserModel.findOne({
          institutionId: auth.institutionId,
          email: body.email
        }).lean();

        if (existing) {
          next(new AppError(409, "DUPLICATE_EMAIL", "A user with this email already exists."));
          return;
        }

        const passwordHash = await hashPassword(body.password);
        const created = await UserModel.create({
          institutionId: auth.institutionId,
          email: body.email,
          fullName: body.fullName,
          passwordHash,
          roles: Array.from(new Set(body.roles)),
          status: "active",
          mustChangePassword: true
        });

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "user.created",
          resourceType: "user",
          resourceId: String(created._id),
          outcome: "success",
          metadata: { assignedRoles: created.roles }
        });

        res.status(201).json(sanitizeUser(created.toObject() as unknown as Record<string, unknown>));
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:id",
    requirePermission("users:manage"),
    validateObjectIdParam("id"),
    validateBody(updateUserSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const targetId = getParamId(req.params.id);
        const body = req.body as z.infer<typeof updateUserSchema>;

        const existing = await UserModel.findOne({
          _id: targetId,
          institutionId: auth.institutionId
        }).lean();

        if (!existing) {
          next(new AppError(404, "USER_NOT_FOUND", "User not found."));
          return;
        }

        // Prevent self-lockout on active admin account
        if (targetId === auth.userId && body.status === "inactive") {
          next(new AppError(400, "SELF_DEACTIVATE_FORBIDDEN", "You cannot deactivate your own active account."));
          return;
        }
        if (targetId === auth.userId && body.roles && !body.roles.includes("administrator")) {
          next(new AppError(400, "SELF_DEMOTE_FORBIDDEN", "You cannot remove your own administrator role."));
          return;
        }

        const updatePayload: Record<string, unknown> = {};
        if (body.fullName !== undefined) updatePayload.fullName = body.fullName;
        if (body.roles !== undefined) updatePayload.roles = Array.from(new Set(body.roles));
        if (body.status !== undefined) updatePayload.status = body.status;

        const updated = await UserModel.findByIdAndUpdate(
          targetId,
          { $set: updatePayload },
          { returnDocument: "after", runValidators: true }
        ).lean();

        // Revoke active sessions immediately on deactivation or role change
        if (body.status === "inactive" || body.roles !== undefined) {
          await SessionModel.updateMany(
            { userId: targetId, revokedAt: { $exists: false } },
            { $set: { revokedAt: new Date() } }
          );
        }

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action:
            body.status === "inactive"
              ? "user.deactivated"
              : body.roles !== undefined
                ? "user.roles_changed"
                : "user.updated",
          resourceType: "user",
          resourceId: targetId,
          outcome: "success",
          metadata: {
            changedFields: Object.keys(updatePayload),
            newRoles: body.roles
          }
        });

        res.json(sanitizeUser(updated as unknown as Record<string, unknown>));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
