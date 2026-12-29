import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateObjectIdParam } from "../../middleware/validate.js";
import { AppError } from "../../utilities/errors.js";
import { recordAuditEvent } from "../audit/audit.service.js";
import { StudentProfileModel } from "../core/models.js";
import { LeaveRequestModel } from "./models.js";
import { canAccessStudent, paramId, resolveUserAcademicScope } from "./scope.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const createLeaveSchema = z
  .object({
    studentId: objectId,
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(5, "Briefly state the leave reason.").max(800)
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "End date cannot precede start date."
  });

const reviewLeaveSchema = z.object({
  action: z.enum(["approve", "reject", "cancel"]),
  comment: z.string().trim().max(400).optional()
});

export function createLeavesRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const filter: Record<string, unknown> = { institutionId: auth.institutionId };

      if (!scope.isInstitutionWide) {
        if (auth.roles.includes("student") || auth.roles.includes("parent")) {
          if (scope.studentIds.length === 0) {
            res.json({ data: [] });
            return;
          }
          filter.studentId = { $in: scope.studentIds };
        } else {
          const students = await StudentProfileModel.find({
            institutionId: auth.institutionId,
            currentGroupId: { $in: scope.groupIds }
          })
            .select("_id")
            .lean();
          filter.studentId = { $in: students.map((s) => s._id) };
        }
      }

      const data = await LeaveRequestModel.find(filter)
        .populate("studentId", "fullName rollNo classLabel")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();

      res.json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(createLeaveSchema), async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = req.body as z.infer<typeof createLeaveSchema>;
      const scope = await resolveUserAcademicScope(auth);

      if (!auth.roles.includes("student") && !auth.roles.includes("parent") && !auth.roles.includes("administrator")) {
        next(new AppError(403, "FORBIDDEN", "Only students, authorized guardians, or administrators can file leave requests."));
        return;
      }

      if (!scope.isInstitutionWide && !scope.studentIds.includes(body.studentId)) {
        next(new AppError(403, "FORBIDDEN", "You can only request leave for yourself or an authorized linked child."));
        return;
      }

      const created = await LeaveRequestModel.create({
        institutionId: auth.institutionId,
        ...body,
        requestedByUserId: auth.userId,
        status: "pending"
      });

      void recordAuditEvent({
        institutionId: auth.institutionId,
        actorUserId: auth.userId,
        actorRoles: auth.roles,
        action: "leave.requested",
        resourceType: "leave_request",
        resourceId: String(created._id),
        outcome: "success"
      });

      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/:id/decision",
    validateObjectIdParam("id"),
    validateBody(reviewLeaveSchema),
    async (req, res, next) => {
      try {
        const auth = req.auth!;
        const { action, comment } = req.body as z.infer<typeof reviewLeaveSchema>;
        const leave = await LeaveRequestModel.findOne({
          _id: paramId(req.params.id),
          institutionId: auth.institutionId
        }).lean();

        if (!leave) {
          next(new AppError(404, "LEAVE_NOT_FOUND", "Leave request not found."));
          return;
        }

        const scope = await resolveUserAcademicScope(auth);

        if (action === "cancel") {
          const isRequester = String(leave.requestedByUserId) === auth.userId;
          if (!isRequester && !auth.roles.includes("administrator")) {
            next(new AppError(403, "FORBIDDEN", "Only the requester or administrator can cancel this leave."));
            return;
          }
        } else {
          const isApprover =
            auth.roles.includes("administrator") ||
            auth.roles.includes("hod") ||
            auth.roles.includes("teacher");
          if (!isApprover) {
            next(new AppError(403, "FORBIDDEN", "You do not have permission to approve or reject leave requests."));
            return;
          }
          const student = await StudentProfileModel.findOne({
            _id: leave.studentId,
            institutionId: auth.institutionId
          })
            .select("currentGroupId")
            .lean();
          if (!canAccessStudent(scope, String(leave.studentId), student?.currentGroupId ? String(student.currentGroupId) : undefined)) {
            next(new AppError(403, "FORBIDDEN", "Student is outside your assigned scope."));
            return;
          }
        }

        const nextStatus = action === "approve" ? "approved" : action === "reject" ? "rejected" : "cancelled";
        const updated = await LeaveRequestModel.findOneAndUpdate(
          { _id: leave._id, status: "pending" },
          {
            $set: {
              status: nextStatus,
              reviewerUserId: auth.userId,
              ...(comment ? { reviewerComment: comment } : {})
            }
          },
          { returnDocument: "after" }
        ).lean();

        if (!updated) {
          next(new AppError(409, "INVALID_TRANSITION", `Cannot "${action}" a leave request that is already "${leave.status}".`));
          return;
        }

        void recordAuditEvent({
          institutionId: auth.institutionId,
          actorUserId: auth.userId,
          actorRoles: auth.roles,
          action: `leave.${nextStatus}`,
          resourceType: "leave_request",
          resourceId: String(leave._id),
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
