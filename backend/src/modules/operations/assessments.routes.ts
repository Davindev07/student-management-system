import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { AssessmentModel } from "./models.js";
import { canTeacherManagePair, paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const createAssessmentSchema = z
  .object({
    academicYearId: objectId,
    groupId: objectId,
    subjectId: objectId,
    title: z.string().trim().min(2).max(120),
    assessmentType: z.enum(["term", "internal", "practical", "semester"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    maxMarks: z.number().min(1).max(1000),
    passingMarks: z.number().min(0).max(1000)
  })
  .refine((v) => v.passingMarks <= v.maxMarks, {
    path: ["passingMarks"],
    message: "Passing marks cannot exceed maximum marks."
  });

const saveMarksSchema = z.object({
  marks: z.array(
    z.object({
      studentId: objectId,
      marksObtained: z.number().min(0).optional(),
      attendanceState: z.enum(["present", "absent", "not_assessed"]).default("present"),
      remark: z.string().trim().max(200).optional()
    })
  )
});

const transitionSchema = z.object({
  action: z.enum(["submit", "return", "approve", "publish"]),
  comment: z.string().trim().max(400).optional()
});

export function createAssessmentsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = { institutionId: auth.institutionId };

      const isFamilyOrStudent = auth.roles.includes("student") || auth.roles.includes("parent");
      if (!scope.isInstitutionWide && isFamilyOrStudent) {
        // CRITICAL: Draft, submitted, returned, and approved results MUST stay hidden until published
        filter.status = "published";
        if (scope.groupIds.length === 0) {
          res.json({ data: [] });
          return;
        }
        filter.groupId = { $in: scope.groupIds };
      } else if (!scope.isInstitutionWide) {
        if (scope.groupIds.length === 0) {
          res.json({ data: [] });
          return;
        }
        filter.groupId = { $in: scope.groupIds };
      }

      const assessments = await AssessmentModel.find(filter)
        .populate("groupId", "label code")
        .populate("subjectId", "name code")
        .sort({ date: -1, createdAt: -1 })
        .lean();

      // Strip peer marks rows for students and parents
      const shaped =
        !scope.isInstitutionWide && isFamilyOrStudent
          ? assessments.map((a) => ({
              ...a,
              marks: a.marks.filter((m) => scope.studentIds.includes(String(m.studentId)))
            }))
          : assessments;

      res.json({ data: shaped });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createAssessmentSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createAssessmentSchema>;
      const scope = await resolveUserAcademicScope(auth);

      if (!canTeacherManagePair(auth, scope, body.groupId, body.subjectId)) {
        next(new AppError(403, "FORBIDDEN", "Not authorized to create assessments for this subject/group."));
        return;
      }

      const created = await AssessmentModel.create({
        institutionId: auth.institutionId,
        ...body,
        createdByUserId: auth.userId,
        status: "draft",
        marks: []
      });

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "assessment.created",
        resourceType: "assessment",
        resourceId: String(created._id),
        outcome: "success"
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  // Bulk marks entry (validates maxMarks + forbids edits once approved/published)
  router.put(
    "/:id/marks",
    validateObjectIdParam("id"),
    validateBody(saveMarksSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof saveMarksSchema>;
        const assessment = await AssessmentModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();

        if (!assessment) {
          next(new AppError(404, "ASSESSMENT_NOT_FOUND", "Assessment not found."));
          return;
        }

        const scope = await resolveUserAcademicScope(auth);
        if (!canTeacherManagePair(auth, scope, String(assessment.groupId), String(assessment.subjectId))) {
          next(new AppError(403, "FORBIDDEN", "Not authorized to enter marks for this assessment."));
          return;
        }

        if (!["draft", "returned"].includes(assessment.status)) {
          next(new AppError(409, "ASSESSMENT_LOCKED", `Cannot edit marks while status is "${assessment.status}".`));
          return;
        }

        for (const m of body.marks) {
          if (m.marksObtained !== undefined && m.marksObtained > assessment.maxMarks) {
            next(
              new AppError(
                400,
                "MARKS_EXCEED_MAX",
                `Marks (${m.marksObtained}) exceed maximum (${assessment.maxMarks}).`
              )
            );
            return;
          }
        }

        const updated = await AssessmentModel.findOneAndUpdate(
          { _id: assessment._id, status: { $in: ["draft", "returned"] } },
          { $set: { marks: body.marks } },
          { new: true }
        ).lean();

        if (!updated) {
          next(new AppError(409, "CONCURRENT_STATUS_CHANGE", "Assessment status changed concurrently; reload and retry."));
          return;
        }

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "assessment.marks_saved",
          resourceType: "assessment",
          resourceId: String(assessment._id),
          outcome: "success",
          metadata: { rowCount: body.marks.length }
        });

        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  // Explicit state-machine transitions: draft -> submitted -> returned/approved -> published
  router.post(
    "/:id/transition",
    validateObjectIdParam("id"),
    validateBody(transitionSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const { action, comment } = req.body as z.infer<typeof transitionSchema>;
        const assessment = await AssessmentModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();

        if (!assessment) {
          next(new AppError(404, "ASSESSMENT_NOT_FOUND", "Assessment not found."));
          return;
        }

        const isReviewer = auth.roles.includes("administrator") || auth.roles.includes("hod");
        const scope = await resolveUserAcademicScope(auth);
        const canTeach = canTeacherManagePair(
          auth,
          scope,
          String(assessment.groupId),
          String(assessment.subjectId)
        );

        let expectedCurrent: string[] = [];
        let nextStatus = assessment.status;

        if (action === "submit") {
          if (!canTeach) {
            next(new AppError(403, "FORBIDDEN", "Only assigned faculty or admin can submit marks."));
            return;
          }
          expectedCurrent = ["draft", "returned"];
          nextStatus = "submitted";
        } else if (action === "approve" || action === "return") {
          if (!isReviewer) {
            next(new AppError(403, "FORBIDDEN", "Only HOD / coordinator or administrator can review marks."));
            return;
          }
          expectedCurrent = ["submitted"];
          nextStatus = action === "approve" ? "approved" : "returned";
        } else if (action === "publish") {
          if (!isReviewer) {
            next(new AppError(403, "FORBIDDEN", "Only HOD / coordinator or administrator can publish results."));
            return;
          }
          expectedCurrent = ["approved"];
          nextStatus = "published";
        }

        const updated = await AssessmentModel.findOneAndUpdate(
          { _id: assessment._id, status: { $in: expectedCurrent } },
          {
            $set: {
              status: nextStatus,
              ...(comment ? { reviewComment: comment } : {}),
              ...(isReviewer ? { reviewedByUserId: auth.userId } : {}),
              ...(nextStatus === "published" ? { publishedAt: new Date() } : {})
            }
          },
          { new: true }
        ).lean();

        if (!updated) {
          next(
            new AppError(
              409,
              "INVALID_TRANSITION",
              `Cannot "${action}" an assessment currently in "${assessment.status}" state.`
            )
          );
          return;
        }

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: `assessment.${action}`,
          resourceType: "assessment",
          resourceId: String(assessment._id),
          outcome: "success",
          metadata: { from: assessment.status, to: nextStatus }
        });

        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
