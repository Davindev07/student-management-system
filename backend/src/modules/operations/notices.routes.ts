import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { NoticeModel } from "./models.js";
import { paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const createNoticeSchema = z.object({
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(4).max(4000),
  audienceType: z.enum(["institution", "department", "group", "role"]),
  audienceId: objectId.optional(),
  audienceRole: z.string().trim().max(32).optional(),
  priority: z.enum(["normal", "important"]).default("normal"),
  pinned: z.boolean().default(false),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(["draft", "published"]).default("published")
});

export function createNoticesRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const today = new Date().toISOString().slice(0, 10);

      const audienceOr: Record<string, unknown>[] = [
        { audienceType: "institution" },
        { audienceType: "role", audienceRole: { $in: auth.roles } }
      ];
      if (scope.departmentIds.length > 0) {
        audienceOr.push({ audienceType: "department", audienceId: { $in: scope.departmentIds } });
      }
      if (scope.groupIds.length > 0) {
        audienceOr.push({ audienceType: "group", audienceId: { $in: scope.groupIds } });
      }

      const filter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        ...(scope.isInstitutionWide
          ? {}
          : {
              status: "published",
              $or: audienceOr,
              $and: [{ $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gte: today } }] }]
            })
      };

      const notices = await NoticeModel.find(filter)
        .sort({ pinned: -1, createdAt: -1 })
        .limit(80)
        .lean();

      res.json({
        data: notices.map((n) => ({
          ...n,
          isRead: n.readByUserIds.some((id) => String(id) === auth.userId),
          readCount: n.readByUserIds.length
        }))
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createNoticeSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createNoticeSchema>;
      const isLeadership =
        auth.roles.includes("administrator") ||
        auth.roles.includes("principal") ||
        auth.roles.includes("hod");
      const isTeacher = auth.roles.includes("teacher");

      if (!isLeadership && !isTeacher) {
        next(new AppError(403, "FORBIDDEN", "Only staff can publish institutional notices."));
        return;
      }

      const scope = await resolveUserAcademicScope(auth);
      if (isTeacher && !isLeadership) {
        if (body.audienceType !== "group" || !body.audienceId || !scope.groupIds.includes(body.audienceId)) {
          next(
            new AppError(
              403,
              "FORBIDDEN",
              "Faculty announcements must target an assigned class or batch."
            )
          );
          return;
        }
      }

      const created = await NoticeModel.create({
        institutionId: auth.institutionId,
        authorUserId: auth.userId,
        ...body,
        readByUserIds: []
      });

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "notice.created",
        resourceType: "notice",
        resourceId: String(created._id),
        outcome: "success",
        metadata: { audienceType: body.audienceType, status: body.status }
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/read", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const updated = await NoticeModel.findOneAndUpdate(
        { _id: paramId(req.params.id), institutionId: auth.institutionId },
        { $addToSet: { readByUserIds: auth.userId } },
        { new: true }
      ).lean();
      if (!updated) {
        next(new AppError(404, "NOTICE_NOT_FOUND", "Notice not found."));
        return;
      }
      res.json({ isRead: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
