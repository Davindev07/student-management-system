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

  return router;
}
