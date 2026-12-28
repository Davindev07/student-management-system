import { Router } from "express";
import { z } from "zod";
import { hasPermission } from "../../config/rbac.js";
import { requireAuth, requirePermission, type AuthContext } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import {
  AcademicGroupModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  TeachingAssignmentModel
} from "../core/models.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier format.");

const createStudentSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  rollNo: z.string().trim().min(1).max(40),
  classLabel: z.string().trim().min(1).max(100),
  departmentId: objectId.optional(),
  programmeId: objectId.optional(),
  currentGroupId: objectId.optional(),
  userId: objectId.optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  phone: z.string().trim().max(30).optional().or(z.literal("").transform(() => undefined)),
  address: z.string().trim().max(300).optional().or(z.literal("").transform(() => undefined)),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
  isAdult: z.boolean().optional()
});

const updateStudentSchema = createStudentSchema.partial().extend({
  status: z.enum(["active", "archived"]).optional()
});

const createFacultySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  employeeCode: z.string().trim().min(1).max(40),
  designation: z.string().trim().min(2).max(80),
  departmentId: objectId.optional(),
  userId: objectId.optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("").transform(() => undefined)),
  phone: z.string().trim().max(30).optional().or(z.literal("").transform(() => undefined))
});

function isDuplicateKeyError(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { code?: number }).code === 11000);
}

function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Resolves the exact MongoDB query filter restricting student visibility based
 * on the authenticated user's roles, institution scope, teaching allocations,
 * department ownership, and verified (consent-checked) guardian links.
 */
async function buildScopedStudentFilter(auth: AuthContext) {
  const base: Record<string, unknown> = { institutionId: auth.institutionId };

  if (hasPermission(auth.roles, "students:read_all")) {
    return base;
  }

  const orClauses: Record<string, unknown>[] = [];

  if (auth.roles.includes("hod")) {
    const depts = await DepartmentModel.find({
      institutionId: auth.institutionId,
      hodUserId: auth.userId
    })
      .select("_id")
      .lean();
    const coordGroups = await AcademicGroupModel.find({
      institutionId: auth.institutionId,
      coordinatorUserId: auth.userId
    })
      .select("_id")
      .lean();
    if (depts.length) {
      orClauses.push({ departmentId: { $in: depts.map((d) => d._id) } });
    }
    if (coordGroups.length) {
      orClauses.push({ currentGroupId: { $in: coordGroups.map((g) => g._id) } });
    }
  }

  if (auth.roles.includes("teacher")) {
    const assignments = await TeachingAssignmentModel.find({
      institutionId: auth.institutionId,
      teacherUserId: auth.userId,
      status: "active"
    })
      .select("groupId")
      .lean();
    if (assignments.length) {
      orClauses.push({ currentGroupId: { $in: assignments.map((a) => a.groupId) } });
    }
  }

  if (auth.roles.includes("student")) {
    orClauses.push({ userId: auth.userId });
  }

  if (auth.roles.includes("parent")) {
    const institution = await InstitutionModel.findById(auth.institutionId)
      .select("requireAdultGuardianConsent")
      .lean();
    const links = await GuardianLinkModel.find({
      institutionId: auth.institutionId,
      guardianUserId: auth.userId,
      status: "active"
    }).lean();

    if (links.length) {
      const candidateIds = links.map((l) => l.studentId);
      const students = await StudentProfileModel.find({
        _id: { $in: candidateIds },
        institutionId: auth.institutionId
      })
        .select("_id isAdult")
        .lean();

      const allowedIds = students
        .filter((st) => {
          const link = links.find((l) => String(l.studentId) === String(st._id));
          if (!link) return false;
          if (st.isAdult && institution?.requireAdultGuardianConsent) {
            return link.consentStatus === "granted";
          }
          return link.consentStatus !== "revoked";
        })
        .map((st) => st._id);

      if (allowedIds.length) {
        orClauses.push({ _id: { $in: allowedIds } });
      }
    }
  }

  if (orClauses.length === 0) {
    // Impossible filter ensures deny-by-default empty result rather than leak
    return { institutionId: auth.institutionId, _id: { $in: [] } };
  }

  return { ...base, $or: orClauses };
}

export function createStudentsV1Router(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const allowed =
        hasPermission(auth.roles, "students:read_all") ||
        hasPermission(auth.roles, "students:read_scoped") ||
        hasPermission(auth.roles, "students:read_self") ||
        hasPermission(auth.roles, "students:read_linked");

      if (!allowed) {
        next(new AppError(403, "FORBIDDEN", "You do not have permission to view student records."));
        return;
      }

      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const status = typeof req.query.status === "string" ? req.query.status : "active";
      const sortByAllowed = new Set(["fullName", "rollNo", "classLabel", "createdAt"]);
      const sortBy =
        typeof req.query.sortBy === "string" && sortByAllowed.has(req.query.sortBy)
          ? req.query.sortBy
          : "createdAt";
      const sortDir = req.query.sortDir === "asc" ? 1 : -1;

      const scoped = await buildScopedStudentFilter(auth);
      const filter: Record<string, unknown> = { ...scoped };
      if (status === "active" || status === "archived") {
        filter.status = status;
      }
      if (search) {
        const re = new RegExp(escapeRegex(search), "i");
        filter.$and = [{ $or: [{ fullName: re }, { rollNo: re }, { classLabel: re }] }];
      }

      const [data, totalItems] = await Promise.all([
        StudentProfileModel.find(filter)
          .sort({ [sortBy]: sortDir })
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        StudentProfileModel.countDocuments(filter)
      ]);

      res.json({
        data,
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

  router.get("/:id", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scoped = await buildScopedStudentFilter(auth);
      const student = await StudentProfileModel.findOne({
        $and: [{ _id: getParamId(req.params.id) }, scoped]
      }).lean();

      if (!student) {
        // Uniform 404 prevents disclosing whether another student's record exists
        next(new AppError(404, "STUDENT_NOT_FOUND", "Student record not found."));
        return;
      }
      res.json(student);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/",
    requirePermission("students:manage"),
    validateBody(createStudentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const created = await StudentProfileModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "student.created",
          resourceType: "student_profile",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_ROLL_NO", "A student with this roll number already exists in this institution."));
          return;
        }
        next(err);
      }
    }
  );

  router.patch(
    "/:id",
    requirePermission("students:manage"),
    validateObjectIdParam("id"),
    validateBody(updateStudentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const updated = await StudentProfileModel.findOneAndUpdate(
          { _id: getParamId(req.params.id), institutionId: auth.institutionId },
          { $set: req.body },
          { new: true, runValidators: true }
        ).lean();
        if (!updated) {
          next(new AppError(404, "STUDENT_NOT_FOUND", "Student record not found."));
          return;
        }
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: req.body.status === "archived" ? "student.archived" : "student.updated",
          resourceType: "student_profile",
          resourceId: String(updated._id),
          outcome: "success"
        });
        res.json(updated);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_ROLL_NO", "Roll number already exists in this institution."));
          return;
        }
        next(err);
      }
    }
  );

  return router;
}

export function createFacultyV1Router(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", requirePermission("faculty:read"), async (req, res, next) => {
    try {
      const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
      const filter: Record<string, unknown> = { institutionId: req.auth!.institutionId };
      if (search) {
        const re = new RegExp(escapeRegex(search), "i");
        filter.$or = [{ fullName: re }, { employeeCode: re }, { designation: re }];
      }
      const data = await FacultyProfileModel.find(filter).sort({ fullName: 1 }).lean();
      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/",
    requirePermission("faculty:manage"),
    validateBody(createFacultySchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const created = await FacultyProfileModel.create({
          institutionId: auth.institutionId,
          ...req.body
        });
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "faculty.created",
          resourceType: "faculty_profile",
          resourceId: String(created._id),
          outcome: "success"
        });
        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_EMPLOYEE_CODE", "A faculty member with this employee code already exists."));
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
