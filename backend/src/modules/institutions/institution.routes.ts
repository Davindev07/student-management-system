import { Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { InstitutionModel } from "../core/models.js";

const updateInstitutionSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  type: z.enum(["school", "college"]).optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  contactEmail: z.string().trim().email().max(160).optional().or(z.literal("")),
  requireAdultGuardianConsent: z.boolean().optional(),
  activeAcademicYearId: z
    .string()
    .regex(/^[a-f\d]{24}$/i)
    .optional()
    .nullable()
});

export function getInstitutionTerminology(type: "school" | "college") {
  if (type === "college") {
    return {
      groupPrimary: "Semester",
      groupSecondary: "Batch",
      unit: "Department",
      track: "Programme"
    };
  }
  return {
    groupPrimary: "Standard / Class",
    groupSecondary: "Section",
    unit: "Wing",
    track: "Stream"
  };
}

export function createInstitutionRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", requirePermission("institution:read"), async (req, res, next) => {
    try {
      const institution = await InstitutionModel.findById(req.auth!.institutionId).lean();
      if (!institution) {
        next(new AppError(404, "INSTITUTION_NOT_FOUND", "Institution record not found."));
        return;
      }
      res.json({
        ...institution,
        _id: String(institution._id),
        terminology: getInstitutionTerminology(institution.type)
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/",
    requirePermission("institution:manage"),
    validateBody(updateInstitutionSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const payload = { ...req.body } as Record<string, unknown>;
        if (payload.contactEmail === "") delete payload.contactEmail;

        const updated = await InstitutionModel.findByIdAndUpdate(
          auth.institutionId,
          { $set: payload },
          { returnDocument: "after", runValidators: true }
        ).lean();

        if (!updated) {
          next(new AppError(404, "INSTITUTION_NOT_FOUND", "Institution record not found."));
          return;
        }

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "institution.updated",
          resourceType: "institution",
          resourceId: String(updated._id),
          outcome: "success",
          metadata: { changedFields: Object.keys(payload) }
        });

        res.json({
          ...updated,
          _id: String(updated._id),
          terminology: getInstitutionTerminology(updated.type)
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
