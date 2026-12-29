import { Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  DepartmentModel,
  FacultyProfileModel,
  ProgrammeModel,
  StudentEnrollmentModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel
} from "../core/models.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier format.");

const createYearSchema = z.object({
  label: z.string().trim().min(4).max(40),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isCurrent: z.boolean().optional()
});

const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24),
  hodUserId: objectId.optional()
});

const createProgrammeSchema = z.object({
  departmentId: objectId,
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24),
  durationTerms: z.number().int().min(1).max(16).default(6)
});

const createGroupSchema = z.object({
  academicYearId: objectId,
  departmentId: objectId.optional(),
  programmeId: objectId.optional(),
  kind: z.enum(["standard", "section", "semester", "batch"]),
  parentGroupId: objectId.optional(),
  coordinatorUserId: objectId.optional(),
  label: z.string().trim().min(1).max(100),
  code: z.string().trim().min(1).max(32)
});

const createSubjectSchema = z.object({
  departmentId: objectId.optional(),
  programmeId: objectId.optional(),
  groupId: objectId.optional(),
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24),
  credits: z.number().min(0).max(20).optional()
});

const createEnrollmentSchema = z.object({
  studentId: objectId,
  academicYearId: objectId,
  groupId: objectId,
  rollNoInYear: z.string().trim().min(1).max(40)
});

const createTeachingAssignmentSchema = z.object({
  facultyId: objectId,
  subjectId: objectId,
  groupId: objectId,
  academicYearId: objectId
});

function isDuplicateKeyError(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { code?: number }).code === 11000);
}

function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function createAcademicsRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  // Combined overview used by Academic Structure console & dropdowns
  router.get("/overview", requirePermission("academics:read"), async (req, res, next) => {
    try {
      const institutionId = req.auth!.institutionId;
      const [years, departments, programmes, groups, subjects, teachingAssignments] =
        await Promise.all([
          AcademicYearModel.find({ institutionId }).sort({ startsOn: -1 }).lean(),
          DepartmentModel.find({ institutionId }).sort({ name: 1 }).lean(),
          ProgrammeModel.find({ institutionId }).sort({ name: 1 }).lean(),
          AcademicGroupModel.find({ institutionId }).sort({ kind: 1, label: 1 }).lean(),
          SubjectModel.find({ institutionId }).sort({ code: 1 }).lean(),
          TeachingAssignmentModel.find({ institutionId, status: "active" }).lean()
        ]);

      res.json({ years, departments, programmes, groups, subjects, teachingAssignments });
    } catch (err) {
      next(err);
    }
  });

  // Academic Years
  router.get("/years", requirePermission("academics:read"), async (req, res, next) => {
    try {
      const years = await AcademicYearModel.find({ institutionId: req.auth!.institutionId })
        .sort({ startsOn: -1 })
        .lean();
      res.json({ data: years });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/years",
    requirePermission("academics:manage"),
    validateBody(createYearSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof createYearSchema>;
        if (body.isCurrent) {
          await AcademicYearModel.updateMany(
            { institutionId: auth.institutionId },
            { $set: { isCurrent: false } }
          );
        }
        const created = await AcademicYearModel.create({
          institutionId: auth.institutionId,
          ...body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "academic_year.created",
          resourceType: "academic_year",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_ACADEMIC_YEAR", "An academic year with that label already exists."));
          return;
        }
        next(err);
      }
    }
  );

  // Departments
  router.get("/departments", requirePermission("academics:read"), async (req, res, next) => {
    try {
      const data = await DepartmentModel.find({ institutionId: req.auth!.institutionId })
        .sort({ name: 1 })
        .lean();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/departments",
    requirePermission("academics:manage"),
    validateBody(createDepartmentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const created = await DepartmentModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "department.created",
          resourceType: "department",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_DEPARTMENT", "A department with that code already exists."));
          return;
        }
        next(err);
      }
    }
  );

  // Programmes
  router.post(
    "/programmes",
    requirePermission("academics:manage"),
    validateBody(createProgrammeSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const dept = await DepartmentModel.findOne({
          _id: req.body.departmentId,
          institutionId: auth.institutionId
        }).lean();
        if (!dept) {
          next(new AppError(404, "DEPARTMENT_NOT_FOUND", "Referenced department not found."));
          return;
        }
        const created = await ProgrammeModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_PROGRAMME", "A programme with that code already exists."));
          return;
        }
        next(err);
      }
    }
  );

  // Academic Groups (Standard / Section / Semester / Batch)
  router.get("/groups", requirePermission("academics:read"), async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = { institutionId: req.auth!.institutionId };
      if (typeof req.query.kind === "string") filter.kind = req.query.kind;
      if (typeof req.query.status === "string") filter.status = req.query.status;
      const data = await AcademicGroupModel.find(filter).sort({ kind: 1, label: 1 }).lean();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/groups",
    requirePermission("academics:manage"),
    validateBody(createGroupSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const year = await AcademicYearModel.findOne({
          _id: req.body.academicYearId,
          institutionId: auth.institutionId
        }).lean();
        if (!year) {
          next(new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "Academic year not found in this institution."));
          return;
        }
        const created = await AcademicGroupModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "academic_group.created",
          resourceType: "academic_group",
          resourceId: String(created._id),
          outcome: "success",
          metadata: { kind: created.kind }
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_GROUP", "An academic group with that code already exists in this year."));
          return;
        }
        next(err);
      }
    }
  );

  // Archive group (non-destructive lifecycle)
  router.patch(
    "/groups/:id/archive",
    requirePermission("academics:manage"),
    validateObjectIdParam("id"),
    async (req, res, next) => {
      try {
        const updated = await AcademicGroupModel.findOneAndUpdate(
          { _id: getParamId(req.params.id), institutionId: req.auth!.institutionId },
          { $set: { status: "archived" } },
          { returnDocument: "after" }
        ).lean();
        if (!updated) {
          next(new AppError(404, "GROUP_NOT_FOUND", "Academic group not found."));
          return;
        }
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  // Subjects
  router.post(
    "/subjects",
    requirePermission("academics:manage"),
    validateBody(createSubjectSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const created = await SubjectModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "subject.created",
          resourceType: "subject",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_SUBJECT", "A subject with that code already exists."));
          return;
        }
        next(err);
      }
    }
  );

  // Student Enrollments
  router.post(
    "/enrollments",
    requirePermission("students:manage"),
    validateBody(createEnrollmentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const [student, year, group] = await Promise.all([
          StudentProfileModel.findOne({ _id: req.body.studentId, institutionId: auth.institutionId }).lean(),
          AcademicYearModel.findOne({ _id: req.body.academicYearId, institutionId: auth.institutionId }).lean(),
          AcademicGroupModel.findOne({ _id: req.body.groupId, institutionId: auth.institutionId }).lean()
        ]);
        if (!student || !year || !group) {
          next(new AppError(404, "ENROLLMENT_REFERENCE_MISSING", "Student, year, or academic group not found in this institution."));
          return;
        }
        const created = await StudentEnrollmentModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        await StudentProfileModel.updateOne(
          { _id: student._id },
          { $set: { currentGroupId: group._id, classLabel: group.label } }
        );
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_ENROLLMENT", "Duplicate enrollment or roll number for this year/group."));
          return;
        }
        next(err);
      }
    }
  );

  // Teaching Assignments
  router.post(
    "/teaching-assignments",
    requirePermission("faculty:manage"),
    validateBody(createTeachingAssignmentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const [faculty, subject, group, year] = await Promise.all([
          FacultyProfileModel.findOne({ _id: req.body.facultyId, institutionId: auth.institutionId }).lean(),
          SubjectModel.findOne({ _id: req.body.subjectId, institutionId: auth.institutionId }).lean(),
          AcademicGroupModel.findOne({ _id: req.body.groupId, institutionId: auth.institutionId }).lean(),
          AcademicYearModel.findOne({ _id: req.body.academicYearId, institutionId: auth.institutionId }).lean()
        ]);
        if (!faculty || !subject || !group || !year) {
          next(new AppError(404, "ASSIGNMENT_REFERENCE_MISSING", "Faculty, subject, group, or academic year not found."));
          return;
        }
        const created = await TeachingAssignmentModel.create({
          institutionId: auth.institutionId,
          facultyId: faculty._id,
          teacherUserId: faculty.userId,
          subjectId: subject._id,
          groupId: group._id,
          academicYearId: year._id
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "teaching_assignment.created",
          resourceType: "teaching_assignment",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_ASSIGNMENT", "This teaching assignment already exists."));
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
