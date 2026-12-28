import { Router } from "express";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import type { StudentRepository } from "./student.repository.js";
import { createStudentSchema, updateStudentSchema } from "./student.schema.js";

/**
 * Creates the Students REST router with explicit repository injection so tests
 * execute fully offline without touching MongoDB Atlas or local daemons.
 *
 * Security note (Phase 2 roadmap):
 * These routes preserve the legacy CRUD contract for Phase 1 migration only.
 * Authentication, institution scoping, and RBAC are scheduled for Phase 2 and
 * must be enabled before any production cutover.
 */
function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function createStudentRouter(repository: StudentRepository): Router {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      const students = await repository.findAll();
      res.json(students);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:id", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const student = await repository.findById(getParamId(req.params.id));
      if (!student) {
        next(new AppError(404, "STUDENT_NOT_FOUND", "Student not found."));
        return;
      }
      res.json(student);
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createStudentSchema), async (req, res, next) => {
    try {
      const saved = await repository.create(req.body);
      res.status(201).json(saved);
    } catch (err) {
      next(err);
    }
  });

  router.put(
    "/:id",
    validateObjectIdParam("id"),
    validateBody(updateStudentSchema),
    async (req, res, next) => {
      try {
        const updated = await repository.updateById(getParamId(req.params.id), req.body);
        if (!updated) {
          next(new AppError(404, "STUDENT_NOT_FOUND", "Student not found."));
          return;
        }
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete("/:id", validateObjectIdParam("id"), async (req, res, next) => {
    try {
      const deleted = await repository.deleteById(getParamId(req.params.id));
      if (!deleted) {
        next(new AppError(404, "STUDENT_NOT_FOUND", "Student not found."));
        return;
      }
      res.json({ message: "Student deleted successfully" });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
