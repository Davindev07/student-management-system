import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { StudentProfileModel } from "../core/models.js";
import { AssignmentModel, SubmissionModel } from "./models.js";
import { canTeacherManagePair, paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const createAssignmentSchema = z.object({
  groupId: objectId,
  subjectId: objectId,
  title: z.string().trim().min(2).max(140),
  instructions: z.string().trim().min(4).max(3000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxMarks: z.number().min(1).max(500).default(20),
  status: z.enum(["draft", "published"]).default("published")
});

const submitSchema = z.object({
  content: z.string().trim().min(1).max(5000),
  externalUrl: z
    .string()
    .trim()
    .url("Provide a valid http/https link.")
    .refine((u) => u.startsWith("https://") || u.startsWith("http://"), "Only http(s) links are allowed.")
    .optional()
    .or(z.literal("").transform(() => undefined))
});

const reviewSubmissionSchema = z.object({
  status: z.enum(["reviewed", "resubmission_requested"]),
  marksAwarded: z.number().min(0).optional(),
  feedback: z.string().trim().max(1000).optional()
});

export function createAssignmentsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = { institutionId: auth.institutionId };

      if (!scope.isInstitutionWide) {
        if (scope.groupIds.length === 0) {
          res.json({ data: [] });
          return;
        }
        filter.groupId = { $in: scope.groupIds };
        if (auth.roles.includes("student") || auth.roles.includes("parent")) {
          filter.status = { $in: ["published", "closed"] };
        }
      }

      const data = await AssignmentModel.find(filter)
        .populate("groupId", "label code")
        .populate("subjectId", "name code")
        .sort({ dueDate: 1 })
        .lean();

      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createAssignmentSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createAssignmentSchema>;
      const scope = await resolveUserAcademicScope(auth);

      if (!canTeacherManagePair(auth, scope, body.groupId, body.subjectId)) {
        next(new AppError(403, "FORBIDDEN", "Not authorized to create assignments for this subject/group."));
        return;
      }

      const created = await AssignmentModel.create({
        institutionId: auth.institutionId,
        ...body,
        createdByUserId: auth.userId
      });
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/:id",
    validateObjectIdParam("id"),
    validateBody(
      z.object({
        title: z.string().trim().min(2).max(140).optional(),
        instructions: z.string().trim().min(4).max(3000).optional(),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        maxMarks: z.number().min(1).max(500).optional(),
        status: z.enum(["draft", "published", "closed"]).optional()
      })
    ),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const existing = await AssignmentModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();
        if (!existing) {
          next(new AppError(404, "ASSIGNMENT_NOT_FOUND", "Assignment not found."));
          return;
        }
        const scope = await resolveUserAcademicScope(auth);
        if (!canTeacherManagePair(auth, scope, String(existing.groupId), String(existing.subjectId))) {
          next(new AppError(403, "FORBIDDEN", "Not authorized to update this assignment."));
          return;
        }
        const updated = await AssignmentModel.findOneAndUpdate(
          { _id: existing._id, institutionId: auth.institutionId },
          { $set: req.body },
          { returnDocument: "after" }
        ).lean();
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/:id/submissions", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const assignment = await AssignmentModel.findOne({
        _id: paramId(req.params.id),
        institutionId: auth.institutionId
      }).lean();
      if (!assignment) {
        next(new AppError(404, "ASSIGNMENT_NOT_FOUND", "Assignment not found."));
        return;
      }
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        assignmentId: assignment._id
      };
      if (!scope.isInstitutionWide && !canTeacherManagePair(auth, scope, String(assignment.groupId), String(assignment.subjectId))) {
        filter.studentId = { $in: scope.studentIds };
      }

      const data = await SubmissionModel.find(filter)
        .populate("studentId", "fullName rollNo")
        .sort({ updatedAt: -1 })
        .lean();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/:id/submit",
    validateObjectIdParam("id"),
    validateBody(submitSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        if (!auth.roles.includes("student")) {
          next(new AppError(403, "FORBIDDEN", "Only students can submit assignment responses."));
          return;
        }
        const assignment = await AssignmentModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId,
          status: "published"
        }).lean();
        if (!assignment) {
          next(new AppError(404, "ASSIGNMENT_NOT_FOUND", "Published assignment not found."));
          return;
        }

        const profile = await StudentProfileModel.findOne({
          institutionId: auth.institutionId,
          userId: auth.userId
        }).lean();
        if (!profile || String(profile.currentGroupId) !== String(assignment.groupId)) {
          next(new AppError(403, "FORBIDDEN", "This assignment is not assigned to your cohort."));
          return;
        }

        const saved = await SubmissionModel.findOneAndUpdate(
          { institutionId: auth.institutionId, assignmentId: assignment._id, studentId: profile._id },
          {
            $set: {
              submittedByUserId: auth.userId,
              content: req.body.content,
              externalUrl: req.body.externalUrl,
              status: "submitted"
            }
          },
          { upsert: true, returnDocument: "after" }
        ).lean();

        res.status(201).json(saved);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/submissions/:submissionId/review",
    validateObjectIdParam("submissionId"),
    validateBody(reviewSubmissionSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const submission = await SubmissionModel.findOne({
          _id: paramId(req.params.submissionId),
          institutionId: auth.institutionId
        }).lean();
        if (!submission) {
          next(new AppError(404, "SUBMISSION_NOT_FOUND", "Submission not found."));
          return;
        }
        const assignment = await AssignmentModel.findOne({
          _id: submission.assignmentId,
          institutionId: auth.institutionId
        }).lean();
        if (!assignment) {
          next(new AppError(404, "ASSIGNMENT_NOT_FOUND", "Parent assignment not found."));
          return;
        }
        const scope = await resolveUserAcademicScope(auth);
        if (!canTeacherManagePair(auth, scope, String(assignment.groupId), String(assignment.subjectId))) {
          next(new AppError(403, "FORBIDDEN", "Not authorized to review this submission."));
          return;
        }
        if (req.body.marksAwarded !== undefined && req.body.marksAwarded > assignment.maxMarks) {
          next(new AppError(400, "MARKS_EXCEED_MAX", `Marks exceed maximum (${assignment.maxMarks}).`));
          return;
        }

        const updated = await SubmissionModel.findByIdAndUpdate(
          submission._id,
          {
            $set: {
              status: req.body.status,
              marksAwarded: req.body.marksAwarded,
              feedback: req.body.feedback,
              reviewedByUserId: auth.userId
            }
          },
          { returnDocument: "after" }
        ).lean();

        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
