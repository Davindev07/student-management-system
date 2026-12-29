import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { AcademicGroupModel, StudentProfileModel, SubjectModel } from "../core/models.js";
import { NoticeModel } from "./models.js";
import { resolveUserAcademicScope } from "./scope.js";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Permission-aware global search powering the Ctrl+K command palette.
 * Strictly filters every entity by institution scope, group assignments,
 * student ownership, and verified guardian links — never discloses
 * unauthorized record names or metadata.
 */
export function createSearchRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2) {
        res.json({ students: [], groups: [], subjects: [], notices: [] });
        return;
      }

      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const re = new RegExp(escapeRegex(q), "i");

      const studentFilter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        $or: [{ fullName: re }, { rollNo: re }]
      };
      if (!scope.isInstitutionWide) {
        if (auth.roles.includes("student") || auth.roles.includes("parent")) {
          studentFilter._id = { $in: scope.studentIds };
        } else {
          studentFilter.currentGroupId = { $in: scope.groupIds };
        }
      }

      const groupFilter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        $or: [{ label: re }, { code: re }],
        ...(scope.isInstitutionWide ? {} : { _id: { $in: scope.groupIds } })
      };

      const subjectFilter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        $or: [{ name: re }, { code: re }]
      };

      const noticeFilter: Record<string, unknown> = {
        institutionId: auth.institutionId,
        title: re,
        ...(scope.isInstitutionWide
          ? {}
          : {
              status: "published",
              $or: [
                { audienceType: "institution" },
                { audienceType: "role", audienceRole: { $in: auth.roles } },
                { audienceType: "group", audienceId: { $in: scope.groupIds } }
              ]
            })
      };

      const [students, groups, subjects, notices] = await Promise.all([
        StudentProfileModel.find(studentFilter).limit(6).select("_id fullName rollNo classLabel").lean(),
        AcademicGroupModel.find(groupFilter).limit(5).select("_id label code kind").lean(),
        SubjectModel.find(subjectFilter).limit(5).select("_id name code").lean(),
        NoticeModel.find(noticeFilter).limit(5).select("_id title priority").lean()
      ]);

      res.json({ students, groups, subjects, notices });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
