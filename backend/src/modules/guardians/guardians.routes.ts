import { Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import {
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  UserModel
} from "../core/models.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier format.");

const createLinkSchema = z.object({
  guardianUserId: objectId,
  studentId: objectId,
  relationship: z.enum(["mother", "father", "guardian", "other"]).default("guardian"),
  consentStatus: z.enum(["not_required", "pending", "granted", "revoked"]).optional()
});

const updateConsentSchema = z.object({
  consentStatus: z.enum(["pending", "granted", "revoked"])
});

function getParamId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function isDuplicateKeyError(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { code?: number }).code === 11000);
}

export function createGuardiansRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  // Parent self-endpoint: list ONLY explicitly linked and authorized children
  router.get("/my-children", requirePermission("students:read_linked"), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const institution = await InstitutionModel.findById(auth.institutionId)
        .select("requireAdultGuardianConsent")
        .lean();

      const links = await GuardianLinkModel.find({
        institutionId: auth.institutionId,
        guardianUserId: auth.userId,
        status: "active"
      }).lean();

      if (!links.length) {
        res.json({ data: [] });
        return;
      }

      const students = await StudentProfileModel.find({
        _id: { $in: links.map((l) => l.studentId) },
        institutionId: auth.institutionId
      }).lean();

      const data = links
        .map((link) => {
          const student = students.find((s) => String(s._id) === String(link.studentId));
          if (!student) return null;
          const requiresConsent = Boolean(student.isAdult && institution?.requireAdultGuardianConsent);
          const authorized = requiresConsent
            ? link.consentStatus === "granted"
            : link.consentStatus !== "revoked";
          if (!authorized) {
            return null;
          }
          return {
            linkId: String(link._id),
            relationship: link.relationship,
            consentStatus: link.consentStatus,
            student
          };
        })
        .filter(Boolean);

      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  // Admin / Principal directory of guardian relationships
  router.get("/", requirePermission("guardians:read"), async (req, res, next) => {
    try {
      const links = await GuardianLinkModel.find({ institutionId: req.auth!.institutionId })
        .populate("guardianUserId", "fullName email status")
        .populate("studentId", "fullName rollNo classLabel isAdult status")
        .sort({ createdAt: -1 })
        .lean();
      res.json({ data: links });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/",
    requirePermission("guardians:manage"),
    validateBody(createLinkSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const body = req.body as z.infer<typeof createLinkSchema>;

        const [guardian, student, institution] = await Promise.all([
          UserModel.findOne({ _id: body.guardianUserId, institutionId: auth.institutionId }).lean(),
          StudentProfileModel.findOne({ _id: body.studentId, institutionId: auth.institutionId }).lean(),
          InstitutionModel.findById(auth.institutionId).select("requireAdultGuardianConsent").lean()
        ]);

        if (!guardian || !student) {
          next(new AppError(404, "LINK_REFERENCE_NOT_FOUND", "Guardian account or student not found in this institution."));
          return;
        }
        if (!guardian.roles.includes("parent")) {
          next(new AppError(400, "USER_NOT_GUARDIAN", "Selected user account must hold the Parent / Guardian role."));
          return;
        }

        // Enforce consent gate for adult college students
        const defaultConsent =
          student.isAdult && institution?.requireAdultGuardianConsent ? "pending" : "not_required";
        const resolvedConsent =
          student.isAdult && institution?.requireAdultGuardianConsent && !body.consentStatus
            ? "pending"
            : body.consentStatus ?? defaultConsent;

        const created = await GuardianLinkModel.create({
          institutionId: auth.institutionId,
          guardianUserId: guardian._id,
          studentId: student._id,
          relationship: body.relationship,
          consentStatus: resolvedConsent,
          status: "active",
          verifiedByUserId: auth.userId
        });

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "guardian_link.created",
          resourceType: "guardian_link",
          resourceId: String(created._id),
          outcome: "success",
          metadata: { relationship: created.relationship, consentStatus: created.consentStatus }
        });

        res.status(201).json(created);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          next(new AppError(409, "DUPLICATE_GUARDIAN_LINK", "This guardian is already linked to this student."));
          return;
        }
        next(err);
      }
    }
  );

  router.patch(
    "/:id/consent",
    requirePermission("guardians:manage"),
    validateObjectIdParam("id"),
    validateBody(updateConsentSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const updated = await GuardianLinkModel.findOneAndUpdate(
          { _id: getParamId(req.params.id), institutionId: auth.institutionId },
          { $set: { consentStatus: req.body.consentStatus } },
          { returnDocument: "after" }
        ).lean();
        if (!updated) {
          next(new AppError(404, "LINK_NOT_FOUND", "Guardian link not found."));
          return;
        }
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "guardian_link.consent_updated",
          resourceType: "guardian_link",
          resourceId: String(updated._id),
          outcome: "success",
          metadata: { consentStatus: updated.consentStatus }
        });
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/:id/revoke",
    requirePermission("guardians:manage"),
    validateObjectIdParam("id"),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const updated = await GuardianLinkModel.findOneAndUpdate(
          { _id: getParamId(req.params.id), institutionId: auth.institutionId },
          { $set: { status: "revoked", consentStatus: "revoked", revokedAt: new Date() } },
          { returnDocument: "after" }
        ).lean();
        if (!updated) {
          next(new AppError(404, "LINK_NOT_FOUND", "Guardian link not found."));
          return;
        }
        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: "guardian_link.revoked",
          resourceType: "guardian_link",
          resourceId: String(updated._id),
          outcome: "success"
        });
        res.json(updated);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
