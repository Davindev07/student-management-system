import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import {
  AcademicGroupModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../core/models.js";
import { getInstitutionTerminology } from "../institutions/institution.routes.js";
import {
  AssessmentModel,
  AssignmentModel,
  LeaveRequestModel,
  NoticeModel
} from "../operations/models.js";
import { resolveUserAcademicScope } from "../operations/scope.js";

/**
 * Returns strictly real, role-permitted foundational workspace information
 * (zero fabricated analytics or mock dashboard counts).
 */
export function createWorkspaceRouter(): Router {
  const router = Router();
  router.use(requireAuth, requirePermission("workspace:read"));

  router.get("/summary", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const institution = await InstitutionModel.findById(auth.institutionId).lean();
      const base = {
        user: {
          id: auth.userId,
          fullName: auth.fullName,
          email: auth.email,
          roles: auth.roles,
          mustChangePassword: auth.mustChangePassword
        },
        institution: institution
          ? {
              id: String(institution._id),
              name: institution.name,
              code: institution.code,
              type: institution.type,
              terminology: getInstitutionTerminology(institution.type)
            }
          : null
      };

      const isAdmin = auth.roles.includes("administrator");
      const isPrincipal = auth.roles.includes("principal");
      const isHod = auth.roles.includes("hod");
      const isTeacher = auth.roles.includes("teacher");
      const isStudent = auth.roles.includes("student");
      const isParent = auth.roles.includes("parent");

      const sections: Record<string, unknown> = {};

      if (isAdmin || isPrincipal) {
        const [usersCount, activeStudents, activeFaculty, activeGroups, activeSubjects, activeLinks] =
          await Promise.all([
            isAdmin ? UserModel.countDocuments({ institutionId: auth.institutionId, status: "active" }) : Promise.resolve(null),
            StudentProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
            FacultyProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
            AcademicGroupModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
            SubjectModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
            GuardianLinkModel.countDocuments({ institutionId: auth.institutionId, status: "active" })
          ]);
        sections.overview = {
          activeUsers: usersCount,
          activeStudents,
          activeFaculty,
          activeGroups,
          activeSubjects,
          activeGuardianLinks: activeLinks
        };
      }

      if (isHod) {
        const [departments, coordinatedGroups] = await Promise.all([
          DepartmentModel.find({ institutionId: auth.institutionId, hodUserId: auth.userId }).lean(),
          AcademicGroupModel.find({ institutionId: auth.institutionId, coordinatorUserId: auth.userId }).lean()
        ]);
        sections.hod = { departments, coordinatedGroups };
      }

      if (isTeacher) {
        const assignments = await TeachingAssignmentModel.find({
          institutionId: auth.institutionId,
          teacherUserId: auth.userId,
          status: "active"
        })
          .populate("subjectId", "name code")
          .populate("groupId", "label code kind")
          .lean();
        sections.teacher = { assignments };
      }

      if (isStudent) {
        const profile = await StudentProfileModel.findOne({
          institutionId: auth.institutionId,
          userId: auth.userId
        })
          .populate("currentGroupId", "label code kind")
          .lean();
        sections.student = { profile };
      }

      if (isParent) {
        const links = await GuardianLinkModel.find({
          institutionId: auth.institutionId,
          guardianUserId: auth.userId,
          status: "active"
        })
          .populate("studentId", "fullName rollNo classLabel isAdult status")
          .lean();
        sections.parent = {
          linkedChildren: links.filter((link) => {
            const st = link.studentId as unknown as { isAdult?: boolean } | null;
            if (!st) return false;
            if (st.isAdult && institution?.requireAdultGuardianConsent) {
              return link.consentStatus === "granted";
            }
            return link.consentStatus !== "revoked";
          })
        };
      }

      res.json({ ...base, sections });
    } catch (err) {
      next(err);
    }
  });

  /**
   * Scholia Action Center — strictly role-scoped, deduplicated, real actionable items.
   * Zero fabricated notifications, zero unauthorized data leakage, bounded queries.
   */
  router.get("/action-center", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const today = new Date().toISOString().slice(0, 10);
      const weekAhead = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

      interface ActionItem {
        id: string;
        category: "security" | "marks" | "leave" | "assignment" | "notice";
        title: string;
        detail: string;
        href: string;
        priority: "high" | "normal";
        createdAt: string;
      }

      const items: ActionItem[] = [];

      if (auth.mfaEnrollmentRequired) {
        items.push({
          id: "security:mfa-required",
          category: "security",
          title: "Complete mandatory MFA enrollment",
          detail: "Enroll an authenticator app before continuing privileged administration.",
          href: "/platform/account",
          priority: "high",
          createdAt: new Date().toISOString()
        });
      }
      if (auth.mustChangePassword) {
        items.push({
          id: "security:password-change",
          category: "security",
          title: "Change your temporary password",
          detail: "Replace the administrator-issued temporary password in Account Security.",
          href: "/platform/account",
          priority: "high",
          createdAt: new Date().toISOString()
        });
      }

      const audienceOr: Record<string, unknown>[] = [
        { audienceType: "institution" },
        { audienceType: "role", audienceRole: { $in: auth.roles } }
      ];
      if (scope.departmentIds.length > 0) {
        audienceOr.push({ audienceType: "department", audienceId: { $in: scope.departmentIds } });
      }
      if (scope.groupIds.length > 0) {
        audienceOr.push({ audienceType: "group", audienceId: { $in: scope.groupIds } });
      }

      const unreadNoticesPromise = NoticeModel.find({
        institutionId: auth.institutionId,
        status: "published",
        readByUserIds: { $ne: auth.userId },
        ...(scope.isInstitutionWide ? {} : { $or: audienceOr }),
        $and: [{ $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gte: today } }] }]
      })
        .select("_id title priority createdAt")
        .sort({ pinned: -1, createdAt: -1 })
        .limit(8)
        .lean();

      const isApprover = auth.roles.some((r) => ["administrator", "principal", "hod"].includes(r));
      const isTeacher = auth.roles.includes("teacher");
      const isLearnerOrParent = auth.roles.some((r) => ["student", "parent"].includes(r));

      const assessmentsPromise = isApprover
        ? AssessmentModel.find({
            institutionId: auth.institutionId,
            status: "submitted",
            ...(scope.isInstitutionWide ? {} : { groupId: { $in: scope.groupIds } })
          })
            .select("_id title date updatedAt")
            .sort({ updatedAt: -1 })
            .limit(6)
            .lean()
        : isTeacher
          ? AssessmentModel.find({
              institutionId: auth.institutionId,
              createdByUserId: auth.userId,
              status: { $in: ["draft", "returned"] }
            })
              .select("_id title status date updatedAt")
              .sort({ updatedAt: -1 })
              .limit(6)
              .lean()
          : Promise.resolve([]);

      const leavesPromise = isApprover
        ? LeaveRequestModel.find({
            institutionId: auth.institutionId,
            status: "pending",
            ...(scope.isInstitutionWide ? {} : { studentId: { $in: scope.studentIds } })
          })
            .select("_id startDate endDate createdAt")
            .sort({ createdAt: -1 })
            .limit(6)
            .lean()
        : isLearnerOrParent
          ? LeaveRequestModel.find({
              institutionId: auth.institutionId,
              studentId: { $in: scope.studentIds },
              status: "pending"
            })
              .select("_id startDate endDate createdAt")
              .sort({ createdAt: -1 })
              .limit(4)
              .lean()
          : Promise.resolve([]);

      const assignmentsPromise =
        isLearnerOrParent || isTeacher
          ? AssignmentModel.find({
              institutionId: auth.institutionId,
              status: "published",
              dueDate: { $gte: today, $lte: weekAhead },
              ...(scope.isInstitutionWide ? {} : { groupId: { $in: scope.groupIds } })
            })
              .select("_id title dueDate updatedAt")
              .sort({ dueDate: 1 })
              .limit(6)
              .lean()
          : Promise.resolve([]);

      const [unreadNotices, assessments, leaves, assignments] = await Promise.all([
        unreadNoticesPromise,
        assessmentsPromise,
        leavesPromise,
        assignmentsPromise
      ]);

      for (const a of assessments) {
        const statusLabel = "status" in a ? String((a as { status?: string }).status) : "submitted";
        items.push({
          id: `assessment:${String(a._id)}`,
          category: "marks",
          title: a.title,
          detail:
            statusLabel === "submitted"
              ? `Awaiting approval · ${a.date}`
              : `${statusLabel === "returned" ? "Returned for correction" : "Draft"} · ${a.date}`,
          href: "/platform/assessments",
          priority: statusLabel === "returned" || statusLabel === "submitted" ? "high" : "normal",
          createdAt: (a.updatedAt ?? new Date()).toISOString()
        });
      }

      for (const l of leaves) {
        items.push({
          id: `leave:${String(l._id)}`,
          category: "leave",
          title: isApprover ? "Pending leave request" : "Leave awaiting review",
          detail: `${l.startDate} to ${l.endDate}`,
          href: "/platform/leaves",
          priority: isApprover ? "high" : "normal",
          createdAt: (l.createdAt ?? new Date()).toISOString()
        });
      }

      for (const asg of assignments) {
        items.push({
          id: `assignment:${String(asg._id)}`,
          category: "assignment",
          title: asg.title,
          detail: `Due ${asg.dueDate}`,
          href: "/platform/assignments",
          priority: "normal",
          createdAt: (asg.updatedAt ?? new Date()).toISOString()
        });
      }

      for (const n of unreadNotices) {
        items.push({
          id: `notice:${String(n._id)}`,
          category: "notice",
          title: n.title,
          detail: n.priority === "important" ? "Important notice · Unread" : "Unread notice",
          href: "/platform/notices",
          priority: n.priority === "important" ? "high" : "normal",
          createdAt: (n.createdAt ?? new Date()).toISOString()
        });
      }

      res.json({
        items: items.slice(0, 24),
        count: items.length,
        generatedAt: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
