import { Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { AssessmentModel, AssignmentModel, HolidayEventModel, LeaveRequestModel } from "./models.js";
import { resolveUserAcademicScope } from "./scope.js";

const createEventSchema = z.object({
  title: z.string().trim().min(2).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kind: z.enum(["holiday", "event", "exam_window"]).default("event"),
  description: z.string().trim().max(400).optional()
});

function escapeIcs(value: string): string {
  return value.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\r?\n/g, "\\n");
}

export function createCalendarRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  async function gatherEvents(auth: NonNullable<typeof globalThis.process> extends never ? never : Parameters<typeof resolveUserAcademicScope>[0]) {
    const scope = await resolveUserAcademicScope(auth);

    const groupFilter = scope.isInstitutionWide ? {} : { groupId: { $in: scope.groupIds } };
    const [holidays, assessments, assignments, leaves] = await Promise.all([
      HolidayEventModel.find({ institutionId: auth.institutionId }).sort({ date: 1 }).lean(),
      scope.isInstitutionWide || scope.groupIds.length > 0
        ? AssessmentModel.find({
            institutionId: auth.institutionId,
            ...groupFilter,
            ...(auth.roles.includes("student") || auth.roles.includes("parent") ? { status: "published" } : {})
          })
            .select("title date assessmentType status")
            .lean()
        : Promise.resolve([]),
      scope.isInstitutionWide || scope.groupIds.length > 0
        ? AssignmentModel.find({
            institutionId: auth.institutionId,
            ...groupFilter,
            status: "published"
          })
            .select("title dueDate")
            .lean()
        : Promise.resolve([]),
      scope.studentIds.length > 0
        ? LeaveRequestModel.find({
            institutionId: auth.institutionId,
            studentId: { $in: scope.studentIds },
            status: "approved"
          })
            .select("startDate endDate")
            .lean()
        : Promise.resolve([])
    ]);

    return [
      ...holidays.map((h) => ({ id: `hol-${h._id}`, date: h.date, title: h.title, kind: h.kind })),
      ...assessments.map((a) => ({ id: `asm-${a._id}`, date: a.date, title: a.title, kind: "assessment" as const })),
      ...assignments.map((a) => ({ id: `asn-${a._id}`, date: a.dueDate, title: `Due: ${a.title}`, kind: "assignment" as const })),
      ...leaves.map((l) => ({ id: `lv-${l._id}`, date: l.startDate, title: `Approved leave (${l.startDate} to ${l.endDate})`, kind: "leave" as const }))
    ].sort((a, b) => a.date.localeCompare(b.date));
  }

  router.get("/", async (req, res, next) => {
    try {
      const data = await gatherEvents(req.auth!);
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  // Downloadable RFC 5545 ICS calendar file (zero paid API required)
  router.get("/export.ics", async (req, res, next) => {
    try {
      const events = await gatherEvents(req.auth!);
      const lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Scholia Academic OS//Calendar//EN",
        "CALSCALE:GREGORIAN"
      ];
      for (const ev of events) {
        const dt = ev.date.replace(/-/g, "");
        lines.push("BEGIN:VEVENT");
        lines.push(`UID:${ev.id}@scholia.local`);
        lines.push(`DTSTART;VALUE=DATE:${dt}`);
        lines.push(`SUMMARY:${escapeIcs(ev.title)}`);
        lines.push(`CATEGORIES:${ev.kind.toUpperCase()}`);
        lines.push("END:VEVENT");
      }
      lines.push("END:VCALENDAR");

      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="scholia-calendar.ics"');
      res.send(lines.join("\r\n"));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/events",
    requirePermission("academics:manage"),
    validateBody(createEventSchema),
    async (req, res, next) => {
      try {
        const created = await HolidayEventModel.create({
          institutionId: req.auth!.institutionId,
          ...req.body
        });
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
