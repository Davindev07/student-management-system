import { Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { FacultyProfileModel } from "../core/models.js";
import { TimetableEntryModel } from "./models.js";
import { paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const entrySchema = z
  .object({
    academicYearId: objectId,
    groupId: objectId,
    subjectId: objectId,
    facultyId: objectId,
    dayOfWeek: z.number().int().min(1).max(7),
    startMinutes: z.number().int().min(0).max(1439),
    endMinutes: z.number().int().min(1).max(1440),
    room: z.string().trim().max(40).optional(),
    slotType: z.enum(["class", "lab", "break"]).default("class"),
    effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
  })
  .refine((v) => v.endMinutes > v.startMinutes, {
    path: ["endMinutes"],
    message: "End time must be after start time."
  });

export function createTimetableRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = { institutionId: auth.institutionId };

      if (typeof req.query.groupId === "string" && /^[a-f\d]{24}$/i.test(req.query.groupId)) {
        filter.groupId = req.query.groupId;
      }
      if (!scope.isInstitutionWide) {
        if (auth.roles.includes("teacher")) {
          filter.$or = [{ teacherUserId: auth.userId }, { groupId: { $in: scope.groupIds } }];
        } else if (scope.groupIds.length > 0) {
          filter.groupId = { $in: scope.groupIds };
        } else {
          res.json({ data: [] });
          return;
        }
      }

      const data = await TimetableEntryModel.find(filter)
        .populate("groupId", "label code")
        .populate("subjectId", "name code")
        .populate("facultyId", "fullName employeeCode")
        .sort({ dayOfWeek: 1, startMinutes: 1 })
        .lean();

      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/",
    requirePermission("academics:manage"),
    validateBody(entrySchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof entrySchema>;

        const overlapFilter = {
          institutionId: auth.institutionId,
          dayOfWeek: body.dayOfWeek,
          status: "active" as const,
          startMinutes: { $lt: body.endMinutes },
          endMinutes: { $gt: body.startMinutes }
        };

        const conflictOr: Record<string, unknown>[] = [
          { facultyId: body.facultyId },
          { groupId: body.groupId }
        ];
        if (body.room) {
          conflictOr.push({ room: body.room });
        }

        const conflict = await TimetableEntryModel.findOne({
          ...overlapFilter,
          $or: conflictOr
        }).lean();

        if (conflict) {
          let reason = "Scheduling conflict detected for overlapping time slot.";
          if (String(conflict.facultyId) === body.facultyId) {
            reason = "Faculty member is already scheduled during this time window.";
          } else if (String(conflict.groupId) === body.groupId) {
            reason = "Academic group already has a session scheduled during this time window.";
          } else if (body.room && conflict.room === body.room) {
            reason = `Room "${body.room}" is already occupied during this time window.`;
          }
          next(new AppError(409, "TIMETABLE_CONFLICT", reason));
          return;
        }

        const faculty = await FacultyProfileModel.findOne({
          _id: body.facultyId,
          institutionId: auth.institutionId
        }).lean();

        const created = await TimetableEntryModel.create({
          institutionId: auth.institutionId,
          ...body,
          teacherUserId: faculty?.userId
        });

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "timetable.created",
          resourceType: "timetable_entry",
          resourceId: String(created._id),
          outcome: "success"
        });

        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:id",
    requirePermission("academics:manage"),
    validateObjectIdParam("id"),
    validateBody(
      z
        .object({
          dayOfWeek: z.number().int().min(1).max(7).optional(),
          startMinutes: z.number().int().min(0).max(1439).optional(),
          endMinutes: z.number().int().min(1).max(1440).optional(),
          room: z.string().trim().max(40).optional(),
          slotType: z.enum(["class", "lab", "break"]).optional(),
          status: z.enum(["active", "cancelled"]).optional()
        })
        .refine(
          (v) =>
            v.startMinutes === undefined ||
            v.endMinutes === undefined ||
            v.endMinutes > v.startMinutes,
          { path: ["endMinutes"], message: "End time must be after start time." }
        )
    ),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const existing = await TimetableEntryModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();
        if (!existing) {
          next(new AppError(404, "TIMETABLE_NOT_FOUND", "Schedule entry not found."));
          return;
        }
        const dayOfWeek = req.body.dayOfWeek ?? existing.dayOfWeek;
        const startMinutes = req.body.startMinutes ?? existing.startMinutes;
        const endMinutes = req.body.endMinutes ?? existing.endMinutes;
        const room = req.body.room ?? existing.room;
        const status = req.body.status ?? existing.status;

        if (endMinutes <= startMinutes) {
          next(new AppError(400, "INVALID_TIME_RANGE", "End time must be after start time."));
          return;
        }

        if (status === "active") {
          const conflictOr: Record<string, unknown>[] = [
            { facultyId: existing.facultyId },
            { groupId: existing.groupId }
          ];
          if (room) conflictOr.push({ room });
          const conflict = await TimetableEntryModel.findOne({
            _id: { $ne: existing._id },
            institutionId: auth.institutionId,
            dayOfWeek,
            status: "active",
            startMinutes: { $lt: endMinutes },
            endMinutes: { $gt: startMinutes },
            $or: conflictOr
          }).lean();
          if (conflict) {
            next(new AppError(409, "TIMETABLE_CONFLICT", "Updated slot conflicts with an existing active schedule entry."));
            return;
          }
        }

        const updated = await TimetableEntryModel.findOneAndUpdate(
          { _id: existing._id, institutionId: auth.institutionId },
          {
            $set: {
              dayOfWeek,
              startMinutes,
              endMinutes,
              room,
              slotType: req.body.slotType ?? existing.slotType,
              status
            }
          },
          { returnDocument: "after" }
        ).lean();
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "timetable.updated",
          resourceType: "timetable_entry",
          resourceId: String(existing._id),
          outcome: "success"
        });
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:id/cancel",
    requirePermission("academics:manage"),
    validateObjectIdParam("id"),
    async (req, res, next) => {
      try {
        const updated = await TimetableEntryModel.findOneAndUpdate(
          { _id: paramId(req.params.id), institutionId: req.auth!.institutionId },
          { $set: { status: "cancelled" } },
          { returnDocument: "after" }
        ).lean();
        if (!updated) {
          next(new AppError(404, "TIMETABLE_NOT_FOUND", "Schedule entry not found."));
          return;
        }
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
