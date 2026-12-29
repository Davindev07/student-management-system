import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { AcademicGroupModel, StudentProfileModel } from "../core/models.js";
import { AttendanceSessionModel, LeaveRequestModel } from "./models.js";
import { canTeacherManagePair, isDuplicateKey, paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const saveAttendanceSchema = z.object({
  academicYearId: objectId,
  groupId: objectId,
  subjectId: objectId.optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodLabel: z.string().trim().min(1).max(40).default("Daily"),
  status: z.enum(["draft", "submitted"]).default("submitted"),
  entries: z
    .array(
      z.object({
        studentId: objectId,
        status: z.enum(["present", "absent", "late", "excused"]),
        remark: z.string().trim().max(200).optional()
      })
    )
    .min(1)
});

const correctAttendanceSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: objectId,
        status: z.enum(["present", "absent", "late", "excused"]),
        remark: z.string().trim().max(200).optional()
      })
    )
    .min(1),
  correctionNote: z.string().trim().min(5, "Explain the reason for this correction.").max(300),
  status: z.enum(["submitted", "locked", "cancelled"]).optional()
});

/**
 * Computes attendance percentage per documented Scholia rule:
 * - Denominator excludes `cancelled` sessions and `excused` student entries.
 * - `present` and `late` both count as attended (late is tracked separately).
 */
export function computeAttendanceSummary(
  sessions: Array<{ status: string; entries: Array<{ studentId: unknown; status: string }> }>,
  studentId: string
) {
  let present = 0;
  let late = 0;
  let absent = 0;
  let excused = 0;

  for (const s of sessions) {
    if (s.status === "cancelled" || s.status === "draft") continue;
    const entry = s.entries.find((e) => String(e.studentId) === studentId);
    if (!entry) continue;
    if (entry.status === "present") present++;
    else if (entry.status === "late") late++;
    else if (entry.status === "absent") absent++;
    else if (entry.status === "excused") excused++;
  }

  const counted = present + late + absent;
  const percentage = counted === 0 ? null : Math.round(((present + late) / counted) * 1000) / 10;
  return { present, late, absent, excused, totalCounted: counted, percentage };
}

export function createAttendanceRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  // Load enrolled roster + approved leaves for a group & date before marking
  router.get("/roster", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const groupId = typeof req.query.groupId === "string" ? req.query.groupId : "";
      const date = typeof req.query.date === "string" ? req.query.date : "";
      const subjectId = typeof req.query.subjectId === "string" ? req.query.subjectId : undefined;

      if (!/^[a-f\d]{24}$/i.test(groupId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        next(new AppError(400, "INVALID_QUERY", "Provide valid groupId and date (YYYY-MM-DD)."));
        return;
      }

      const scope = await resolveUserAcademicScope(auth);
      if (!canTeacherManagePair(auth, scope, groupId, subjectId) && !scope.isInstitutionWide) {
        next(new AppError(403, "FORBIDDEN", "You are not assigned to this academic group."));
        return;
      }

      const students = await StudentProfileModel.find({
        institutionId: auth.institutionId,
        currentGroupId: groupId,
        status: "active"
      })
        .sort({ rollNo: 1 })
        .select("_id fullName rollNo classLabel")
        .lean();

      const approvedLeaves = await LeaveRequestModel.find({
        institutionId: auth.institutionId,
        studentId: { $in: students.map((s) => s._id) },
        status: "approved",
        startDate: { $lte: date },
        endDate: { $gte: date }
      })
        .select("studentId startDate endDate")
        .lean();

      const leaveStudentIds = new Set(approvedLeaves.map((l) => String(l.studentId)));
      res.json({
        data: students.map((s) => ({
          ...s,
          hasApprovedLeave: leaveStudentIds.has(String(s._id))
        }))
      });
    } catch (err) {
      next(err);
    }
  });

  // List attendance sessions strictly within caller's scope
  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = { institutionId: auth.institutionId };

      if (typeof req.query.groupId === "string" && /^[a-f\d]{24}$/i.test(req.query.groupId)) {
        filter.groupId = req.query.groupId;
      }
      if (typeof req.query.from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)) {
        filter.date = { ...((filter.date as Record<string, string>) || {}), $gte: req.query.from };
      }
      if (typeof req.query.to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) {
        filter.date = { ...((filter.date as Record<string, string>) || {}), $lte: req.query.to };
      }

      if (!scope.isInstitutionWide) {
        if (auth.roles.includes("student") || auth.roles.includes("parent")) {
          if (scope.studentIds.length === 0) {
            res.json({ data: [] });
            return;
          }
          filter.status = { $in: ["submitted", "locked"] };
          filter["entries.studentId"] = { $in: scope.studentIds };
        } else {
          if (scope.groupIds.length === 0) {
            res.json({ data: [] });
            return;
          }
          filter.groupId = { $in: scope.groupIds };
        }
      }

      const sessions = await AttendanceSessionModel.find(filter)
        .populate("groupId", "label code kind")
        .populate("subjectId", "name code")
        .sort({ date: -1, createdAt: -1 })
        .limit(100)
        .lean();

      // Shape response so students/parents never see peers' attendance rows
      const shaped =
        !scope.isInstitutionWide && (auth.roles.includes("student") || auth.roles.includes("parent"))
          ? sessions.map((s) => ({
              ...s,
              entries: s.entries.filter((e) => scope.studentIds.includes(String(e.studentId)))
            }))
          : sessions;

      res.json({ data: shaped });
    } catch (err) {
      next(err);
    }
  });

  // Student-scoped attendance percentage summary
  router.get("/summary/:studentId", validateObjectIdParam("studentId"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const studentId = paramId(req.params.studentId);
      const scope = await resolveUserAcademicScope(auth);

      const student = await StudentProfileModel.findOne({
        _id: studentId,
        institutionId: auth.institutionId
      }).lean();
      if (!student) {
        next(new AppError(404, "STUDENT_NOT_FOUND", "Student not found."));
        return;
      }
      const allowed =
        scope.isInstitutionWide ||
        scope.studentIds.includes(studentId) ||
        (student.currentGroupId && scope.groupIds.includes(String(student.currentGroupId)));
      if (!allowed) {
        next(new AppError(404, "STUDENT_NOT_FOUND", "Student not found."));
        return;
      }

      const sessions = await AttendanceSessionModel.find({
        institutionId: auth.institutionId,
        "entries.studentId": student._id,
        status: { $in: ["submitted", "locked"] }
      }).lean();

      res.json({
        studentId,
        ...computeAttendanceSummary(sessions, studentId)
      });
    } catch (err) {
      next(err);
    }
  });

  // Create attendance register (enforces teaching assignment + unique register)
  router.post("/", validateBody(saveAttendanceSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof saveAttendanceSchema>;
      const scope = await resolveUserAcademicScope(auth);

      if (!canTeacherManagePair(auth, scope, body.groupId, body.subjectId)) {
        next(new AppError(403, "FORBIDDEN", "You are not authorized to mark attendance for this group/subject."));
        return;
      }

      const group = await AcademicGroupModel.findOne({
        _id: body.groupId,
        institutionId: auth.institutionId
      }).lean();
      if (!group) {
        next(new AppError(404, "GROUP_NOT_FOUND", "Academic group not found."));
        return;
      }

      const created = await AttendanceSessionModel.create({
        institutionId: auth.institutionId,
        academicYearId: body.academicYearId,
        groupId: body.groupId,
        subjectId: body.subjectId,
        recordedByUserId: auth.userId,
        date: body.date,
        periodLabel: body.periodLabel,
        status: body.status,
        entries: body.entries
      });

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "attendance.recorded",
        resourceType: "attendance_session",
        resourceId: String(created._id),
        outcome: "success",
        metadata: { date: body.date, periodLabel: body.periodLabel, status: body.status, entryCount: body.entries.length }
      });

      res.status(201).json(created);
    } catch (err) {
      if (isDuplicateKey(err)) {
        next(new AppError(409, "DUPLICATE_ATTENDANCE", "Attendance for this group, subject, date, and period already exists."));
        return;
      }
      next(err);
    }
  });

  // Authorized auditable correction or lock
  router.patch(
    "/:id",
    validateObjectIdParam("id"),
    validateBody(correctAttendanceSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof correctAttendanceSchema>;
        const existing = await AttendanceSessionModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();

        if (!existing) {
          next(new AppError(404, "ATTENDANCE_NOT_FOUND", "Attendance session not found."));
          return;
        }

        const scope = await resolveUserAcademicScope(auth);
        if (
          !canTeacherManagePair(
            auth,
            scope,
            String(existing.groupId),
            existing.subjectId ? String(existing.subjectId) : undefined
          )
        ) {
          next(new AppError(403, "FORBIDDEN", "Not authorized to modify this attendance register."));
          return;
        }

        if (existing.status === "locked" && !auth.roles.includes("administrator") && !auth.roles.includes("hod")) {
          next(new AppError(403, "ATTENDANCE_LOCKED", "Locked attendance can only be corrected by HOD or Administrator."));
          return;
        }

        const updated = await AttendanceSessionModel.findByIdAndUpdate(
          existing._id,
          {
            $set: {
              entries: body.entries,
              correctionNote: body.correctionNote,
              reviewedByUserId: auth.userId,
              ...(body.status ? { status: body.status } : {})
            }
          },
          { returnDocument: "after" }
        ).lean();

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "attendance.corrected",
          resourceType: "attendance_session",
          resourceId: String(existing._id),
          outcome: "success",
          metadata: { note: body.correctionNote, newStatus: body.status ?? existing.status }
        });

        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
