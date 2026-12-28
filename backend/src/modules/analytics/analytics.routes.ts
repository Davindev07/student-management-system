import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { AppError } from "../../utilities/errors.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  AuditLogModel,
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
  AttendanceSessionModel,
  LeaveRequestModel,
  NoticeModel,
  SubmissionModel,
  TimetableEntryModel
} from "../operations/models.js";
import { resolveUserAcademicScope } from "../operations/scope.js";

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

function toObjectId(id: string) {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats RFC 4180 CSV cells.
 */
export function neutralizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(neutralizeCsvCell).join(","),
    ...rows.map((r) => r.map(neutralizeCsvCell).join(","))
  ].join("\r\n");
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function isoDayOfWeek(): number {
  const jsDay = new Date().getDay(); // 0 Sun .. 6 Sat
  return jsDay === 0 ? 7 : jsDay;
}

function pct(num: number, den: number): number | null {
  if (!den || den <= 0) return null;
  return Math.round((num / den) * 1000) / 10;
}

export const METRIC_DEFINITIONS = {
  attendanceRate:
    "Percentage of (present + late) entries divided by total recorded (present + late + absent) entries. Cancelled sessions and excused entries are excluded from the denominator.",
  publishedPerformance:
    "Average percentage score across published assessments only (normalised per assessment maxMarks). Absent/not_assessed rows are excluded.",
  assignmentCompletion:
    "Submitted/reviewed submissions divided by (published assignments × eligible active students in cohort)."
};

async function computeAttendanceOverview(
  institutionId: string,
  extraMatch: Record<string, unknown> = {},
  studentFilterId?: string
): Promise<{
  totalRecorded: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  percentage: number | null;
}> {
  const instId = toObjectId(institutionId);
  const pipeline: mongoose.PipelineStage[] = [
    { $match: { institutionId: instId, status: { $ne: "cancelled" }, ...extraMatch } },
    { $unwind: "$entries" }
  ];
  if (studentFilterId) {
    pipeline.push({ $match: { "entries.studentId": toObjectId(studentFilterId) } });
  }
  pipeline.push({
    $group: {
      _id: "$entries.status",
      count: { $sum: 1 }
    }
  });
  const rows = await AttendanceSessionModel.aggregate<{ _id: string; count: number }>(pipeline);
  const map = new Map(rows.map((r) => [r._id, r.count]));
  const present = map.get("present") ?? 0;
  const late = map.get("late") ?? 0;
  const absent = map.get("absent") ?? 0;
  const excused = map.get("excused") ?? 0;
  const denominator = present + late + absent;
  return {
    totalRecorded: denominator + excused,
    present,
    late,
    absent,
    excused,
    percentage: pct(present + late, denominator)
  };
}

async function computeAttendanceByGroup(
  institutionId: string,
  groupIds?: string[],
  dateMatch: Record<string, unknown> = {}
) {
  const instId = toObjectId(institutionId);
  const match: Record<string, unknown> = {
    institutionId: instId,
    status: { $ne: "cancelled" },
    ...dateMatch
  };
  if (groupIds) {
    match.groupId = { $in: groupIds.map(toObjectId) };
  }
  const rows = await AttendanceSessionModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    present: number;
    late: number;
    absent: number;
    excused: number;
    sessions: mongoose.Types.ObjectId[];
  }>([
    { $match: match },
    { $unwind: "$entries" },
    {
      $group: {
        _id: "$groupId",
        present: { $sum: { $cond: [{ $eq: ["$entries.status", "present"] }, 1, 0] } },
        late: { $sum: { $cond: [{ $eq: ["$entries.status", "late"] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ["$entries.status", "absent"] }, 1, 0] } },
        excused: { $sum: { $cond: [{ $eq: ["$entries.status", "excused"] }, 1, 0] } },
        sessions: { $addToSet: "$_id" }
      }
    }
  ]);

  const groups = await AcademicGroupModel.find({
    institutionId: instId,
    ...(groupIds ? { _id: { $in: groupIds } } : {})
  })
    .select("label code departmentId")
    .lean();
  const groupMap = new Map(groups.map((g) => [String(g._id), g]));

  return rows.map((r) => {
    const den = r.present + r.late + r.absent;
    const g = groupMap.get(String(r._id));
    return {
      groupId: String(r._id),
      groupLabel: g?.label ?? "Group",
      groupCode: g?.code ?? "",
      sessionCount: r.sessions.length,
      present: r.present,
      late: r.late,
      absent: r.absent,
      excused: r.excused,
      percentage: pct(r.present + r.late, den)
    };
  });
}

async function computePublishedPerformanceByGroup(
  institutionId: string,
  groupIds?: string[]
) {
  const instId = toObjectId(institutionId);
  const match: Record<string, unknown> = { institutionId: instId, status: "published" };
  if (groupIds) match.groupId = { $in: groupIds.map(toObjectId) };

  const rows = await AssessmentModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    avgPct: number;
    assessments: mongoose.Types.ObjectId[];
    gradedEntries: number;
    passEntries: number;
  }>([
    { $match: match },
    { $unwind: "$marks" },
    {
      $match: {
        "marks.attendanceState": "present",
        "marks.marksObtained": { $ne: null }
      }
    },
    {
      $group: {
        _id: "$groupId",
        avgPct: { $avg: { $multiply: [{ $divide: ["$marks.marksObtained", "$maxMarks"] }, 100] } },
        assessments: { $addToSet: "$_id" },
        gradedEntries: { $sum: 1 },
        passEntries: {
          $sum: { $cond: [{ $gte: ["$marks.marksObtained", "$passingMarks"] }, 1, 0] }
        }
      }
    }
  ]);

  const groups = await AcademicGroupModel.find({
    institutionId: instId,
    ...(groupIds ? { _id: { $in: groupIds } } : {})
  })
    .select("label code")
    .lean();
  const groupMap = new Map(groups.map((g) => [String(g._id), g]));

  return rows.map((r) => ({
    groupId: String(r._id),
    groupLabel: groupMap.get(String(r._id))?.label ?? "Group",
    assessmentCount: r.assessments.length,
    gradedEntries: r.gradedEntries,
    averagePercentage: Math.round(r.avgPct * 10) / 10,
    passRate: pct(r.passEntries, r.gradedEntries)
  }));
}

function buildDateFilter(from?: unknown, to?: unknown, field = "date"): Record<string, unknown> {
  const f: Record<string, string> = {};
  if (typeof from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(from)) f.$gte = from;
  if (typeof to === "string" && /^\d{4}-\d{2}-\d{2}$/.test(to)) f.$lte = to;
  return Object.keys(f).length > 0 ? { [field]: f } : {};
}

export function createAnalyticsRouter(): Router {
  const router = Router();
  router.use(requireAuth, requirePermission("workspace:read"));

  /**
   * Role-specific, permission-aware analytics payload for all 6 dashboards.
   * Never leaks cross-tenant, unassigned, unpublished, or unlinked records.
   */
  router.get("/dashboard", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const institution = await InstitutionModel.findById(auth.institutionId).lean();
      const today = todayIso();
      const dow = isoDayOfWeek();
      const instObjId = toObjectId(auth.institutionId);
      const dateMatch = buildDateFilter(req.query.from, req.query.to, "date");

      const requestedRole = typeof req.query.role === "string" ? req.query.role : "";
      const activeRole = auth.roles.includes(requestedRole as typeof auth.roles[number])
        ? requestedRole
        : auth.roles[0];

      const base = {
        activeRole,
        availableRoles: auth.roles,
        institution: institution
          ? {
              id: String(institution._id),
              name: institution.name,
              code: institution.code,
              type: institution.type,
              timezone: institution.timezone,
              requireAdultGuardianConsent: institution.requireAdultGuardianConsent,
              terminology: getInstitutionTerminology(institution.type)
            }
          : null,
        metricDefinitions: METRIC_DEFINITIONS,
        generatedAt: new Date().toISOString()
      };

      // 1. ADMINISTRATOR — institutional operations command center
      if (activeRole === "administrator") {
        const [
          activeUsers,
          activeStudents,
          archivedStudents,
          activeFaculty,
          activeGroups,
          departmentsCount,
          subjectsCount,
          activeAcademicYears,
          activeGuardianLinks,
          groupDistribution,
          recentAudit,
          pendingLeaves,
          pendingApprovals,
          attendanceOverall
        ] = await Promise.all([
          UserModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          StudentProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          StudentProfileModel.countDocuments({ institutionId: auth.institutionId, status: "archived" }),
          FacultyProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          AcademicGroupModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          DepartmentModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          SubjectModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          AcademicYearModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          GuardianLinkModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          StudentProfileModel.aggregate<{ _id: string; count: number }>([
            { $match: { institutionId: instObjId, status: "active" } },
            { $group: { _id: "$classLabel", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 8 }
          ]),
          AuditLogModel.find({ institutionId: auth.institutionId })
            .select("action resourceType outcome createdAt actorRoles")
            .sort({ createdAt: -1 })
            .limit(8)
            .lean(),
          LeaveRequestModel.countDocuments({ institutionId: auth.institutionId, status: "pending" }),
          AssessmentModel.countDocuments({ institutionId: auth.institutionId, status: "submitted" }),
          computeAttendanceOverview(auth.institutionId, dateMatch)
        ]);

        const setupTasks = [
          { label: "Configure academic year", done: activeAcademicYears > 0, href: "/platform/academics" },
          { label: "Create classes or batches", done: activeGroups > 0, href: "/platform/academics" },
          { label: "Add subjects", done: subjectsCount > 0, href: "/platform/academics" },
          { label: "Register faculty profiles", done: activeFaculty > 0, href: "/platform/faculty" },
          { label: "Enroll students", done: activeStudents > 0, href: "/platform/students" },
          { label: "Link guardian accounts", done: activeGuardianLinks > 0, href: "/platform/guardians" }
        ];

        res.json({
          ...base,
          dashboard: {
            kind: "administrator",
            totals: {
              activeUsers,
              activeStudents,
              archivedStudents,
              activeFaculty,
              activeGroups,
              departmentsCount,
              subjectsCount,
              activeAcademicYears,
              activeGuardianLinks,
              pendingLeaves,
              pendingApprovals
            },
            attendanceOverall,
            groupDistribution: groupDistribution.map((g) => ({
              label: g._id || "Unassigned",
              count: g.count
            })),
            setupTasks,
            recentAudit: recentAudit.map((a) => ({
              id: String(a._id),
              action: a.action,
              resourceType: a.resourceType,
              outcome: a.outcome,
              actorRoles: a.actorRoles,
              createdAt: a.createdAt
            }))
          }
        });
        return;
      }

      // 2. PRINCIPAL / DIRECTOR — leadership oversight & trends
      if (activeRole === "principal") {
        const [
          activeStudents,
          activeFaculty,
          activeGroups,
          attendanceOverall,
          attendanceByGroup,
          performanceByGroup,
          attendanceTrend,
          leaveCounts,
          publishedAssessmentsCount,
          totalAssessmentsCount,
          publishedAssignmentsCount,
          submissionsCount,
          recentNotices
        ] = await Promise.all([
          StudentProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          FacultyProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          AcademicGroupModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          computeAttendanceOverview(auth.institutionId, dateMatch),
          computeAttendanceByGroup(auth.institutionId, undefined, dateMatch),
          computePublishedPerformanceByGroup(auth.institutionId),
          AttendanceSessionModel.aggregate<{
            _id: string;
            present: number;
            late: number;
            absent: number;
          }>([
            { $match: { institutionId: instObjId, status: { $ne: "cancelled" }, ...dateMatch } },
            { $unwind: "$entries" },
            {
              $group: {
                _id: "$date",
                present: { $sum: { $cond: [{ $eq: ["$entries.status", "present"] }, 1, 0] } },
                late: { $sum: { $cond: [{ $eq: ["$entries.status", "late"] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ["$entries.status", "absent"] }, 1, 0] } }
              }
            },
            { $sort: { _id: -1 } },
            { $limit: 14 }
          ]),
          LeaveRequestModel.aggregate<{ _id: string; count: number }>([
            { $match: { institutionId: instObjId } },
            { $group: { _id: "$status", count: { $sum: 1 } } }
          ]),
          AssessmentModel.countDocuments({ institutionId: auth.institutionId, status: "published" }),
          AssessmentModel.countDocuments({ institutionId: auth.institutionId }),
          AssignmentModel.countDocuments({ institutionId: auth.institutionId, status: "published" }),
          SubmissionModel.countDocuments({ institutionId: auth.institutionId }),
          NoticeModel.find({ institutionId: auth.institutionId, status: "published" })
            .sort({ pinned: -1, createdAt: -1 })
            .limit(5)
            .select("title priority createdAt audienceType")
            .lean()
        ]);

        const leaveSummary = Object.fromEntries(leaveCounts.map((l) => [l._id, l.count]));
        const supportIndicators = attendanceByGroup.filter(
          (g) => g.percentage !== null && g.percentage < 75
        );

        res.json({
          ...base,
          dashboard: {
            kind: "principal",
            totals: {
              activeStudents,
              activeFaculty,
              activeGroups,
              publishedAssessments: publishedAssessmentsCount,
              totalAssessments: totalAssessmentsCount,
              publishedAssignments: publishedAssignmentsCount,
              submissionsCount
            },
            attendanceOverall,
            attendanceByGroup,
            performanceByGroup,
            attendanceTrend: attendanceTrend.reverse().map((d) => ({
              date: d._id,
              percentage: pct(d.present + d.late, d.present + d.late + d.absent)
            })),
            leaveSummary: {
              pending: leaveSummary.pending ?? 0,
              approved: leaveSummary.approved ?? 0,
              rejected: leaveSummary.rejected ?? 0,
              cancelled: leaveSummary.cancelled ?? 0
            },
            supportIndicators,
            recentNotices
          }
        });
        return;
      }

      // 3. HOD / SUPERVISOR — departmental operations
      if (activeRole === "hod") {
        const gIds = scope.groupIds;
        const [
          departments,
          coordinatedGroups,
          attendanceByGroup,
          performanceByGroup,
          pendingApprovals,
          awaitingPublish,
          pendingLeaves,
          lowAttendanceStudents
        ] = await Promise.all([
          DepartmentModel.find({ _id: { $in: scope.departmentIds }, institutionId: auth.institutionId })
            .select("name code")
            .lean(),
          AcademicGroupModel.find({ _id: { $in: gIds }, institutionId: auth.institutionId })
            .select("label code kind")
            .lean(),
          gIds.length ? computeAttendanceByGroup(auth.institutionId, gIds, dateMatch) : Promise.resolve([]),
          gIds.length ? computePublishedPerformanceByGroup(auth.institutionId, gIds) : Promise.resolve([]),
          gIds.length
            ? AssessmentModel.find({ institutionId: auth.institutionId, groupId: { $in: gIds }, status: "submitted" })
                .populate("groupId", "label")
                .populate("subjectId", "name")
                .select("title date maxMarks groupId subjectId")
                .lean()
            : Promise.resolve([]),
          gIds.length
            ? AssessmentModel.find({ institutionId: auth.institutionId, groupId: { $in: gIds }, status: "approved" })
                .populate("groupId", "label")
                .populate("subjectId", "name")
                .select("title date groupId subjectId")
                .lean()
            : Promise.resolve([]),
          (async () => {
            if (!gIds.length) return [];
            const st = await StudentProfileModel.find({
              institutionId: auth.institutionId,
              currentGroupId: { $in: gIds }
            })
              .select("_id")
              .lean();
            if (!st.length) return [];
            return LeaveRequestModel.find({
              institutionId: auth.institutionId,
              studentId: { $in: st.map((s) => s._id) },
              status: "pending"
            })
              .populate("studentId", "fullName rollNo classLabel")
              .limit(10)
              .lean();
          })(),
          gIds.length
            ? AttendanceSessionModel.aggregate<{
                _id: mongoose.Types.ObjectId;
                present: number;
                late: number;
                absent: number;
              }>([
                {
                  $match: {
                    institutionId: instObjId,
                    groupId: { $in: gIds.map(toObjectId) },
                    status: { $ne: "cancelled" }
                  }
                },
                { $unwind: "$entries" },
                {
                  $group: {
                    _id: "$entries.studentId",
                    present: { $sum: { $cond: [{ $eq: ["$entries.status", "present"] }, 1, 0] } },
                    late: { $sum: { $cond: [{ $eq: ["$entries.status", "late"] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ["$entries.status", "absent"] }, 1, 0] } }
                  }
                }
              ])
            : Promise.resolve([])
        ]);

        const attentionIds = lowAttendanceStudents
          .filter((r) => {
            const den = r.present + r.late + r.absent;
            return den > 0 && ((r.present + r.late) / den) * 100 < 75;
          })
          .map((r) => r._id);
        const attentionProfiles = attentionIds.length
          ? await StudentProfileModel.find({
              _id: { $in: attentionIds },
              institutionId: auth.institutionId
            })
              .select("fullName rollNo classLabel")
              .lean()
          : [];
        const profileMap = new Map(attentionProfiles.map((p) => [String(p._id), p]));

        res.json({
          ...base,
          dashboard: {
            kind: "hod",
            departments,
            coordinatedGroups,
            attendanceByGroup,
            performanceByGroup,
            pendingApprovals,
            awaitingPublish,
            pendingLeaves,
            studentsNeedingAttention: lowAttendanceStudents
              .filter((r) => {
                const den = r.present + r.late + r.absent;
                return den > 0 && ((r.present + r.late) / den) * 100 < 75;
              })
              .slice(0, 10)
              .map((r) => ({
                studentId: String(r._id),
                fullName: profileMap.get(String(r._id))?.fullName ?? "Student",
                rollNo: profileMap.get(String(r._id))?.rollNo ?? "",
                classLabel: profileMap.get(String(r._id))?.classLabel ?? "",
                percentage: pct(r.present + r.late, r.present + r.late + r.absent)
              }))
          }
        });
        return;
      }

      // 4. TEACHER / FACULTY — daily teaching desk
      if (activeRole === "teacher") {
        const [assignments, todaySchedule, recordedToday, draftAssessments, reviewQueue, notices] =
          await Promise.all([
            TeachingAssignmentModel.find({
              institutionId: auth.institutionId,
              teacherUserId: auth.userId,
              status: "active"
            })
              .populate("groupId", "label code")
              .populate("subjectId", "name code")
              .lean(),
            TimetableEntryModel.find({
              institutionId: auth.institutionId,
              teacherUserId: auth.userId,
              dayOfWeek: dow,
              status: "active"
            })
              .populate("groupId", "label")
              .populate("subjectId", "name code")
              .sort({ startMinutes: 1 })
              .lean(),
            AttendanceSessionModel.find({
              institutionId: auth.institutionId,
              recordedByUserId: auth.userId,
              date: today
            })
              .select("groupId subjectId status")
              .lean(),
            scope.groupIds.length
              ? AssessmentModel.find({
                  institutionId: auth.institutionId,
                  groupId: { $in: scope.groupIds },
                  status: { $in: ["draft", "returned"] }
                })
                  .populate("groupId", "label")
                  .populate("subjectId", "name")
                  .select("title status date maxMarks groupId subjectId")
                  .lean()
              : Promise.resolve([]),
            (async () => {
              if (!scope.groupIds.length) return [];
              const myAssignments = await AssignmentModel.find({
                institutionId: auth.institutionId,
                createdByUserId: auth.userId
              })
                .select("_id title dueDate")
                .lean();
              if (!myAssignments.length) return [];
              const subs = await SubmissionModel.countDocuments({
                institutionId: auth.institutionId,
                assignmentId: { $in: myAssignments.map((a) => a._id) },
                status: "submitted"
              });
              return [{ count: subs, assignmentCount: myAssignments.length }];
            })(),
            NoticeModel.find({
              institutionId: auth.institutionId,
              status: "published",
              $or: [
                { audienceType: "institution" },
                { audienceType: "role", audienceRole: "teacher" },
                { audienceType: "group", audienceId: { $in: scope.groupIds } }
              ]
            })
              .sort({ pinned: -1, createdAt: -1 })
              .limit(5)
              .select("title priority createdAt")
              .lean()
          ]);

        const recordedSet = new Set(
          recordedToday.map((s) => `${String(s.groupId)}:${s.subjectId ? String(s.subjectId) : ""}`)
        );
        const attendancePending = assignments.filter(
          (a) => !recordedSet.has(`${String(a.groupId?._id ?? a.groupId)}:${String(a.subjectId?._id ?? a.subjectId)}`)
        );

        res.json({
          ...base,
          dashboard: {
            kind: "teacher",
            assignments,
            todaySchedule,
            attendancePending,
            draftAssessments,
            submissionsAwaitingReview: reviewQueue[0]?.count ?? 0,
            myAssignmentsCount: reviewQueue[0]?.assignmentCount ?? 0,
            notices
          }
        });
        return;
      }

      // 5. STUDENT & 6. PARENT — personalized single-student academic snapshot
      if (activeRole === "student" || activeRole === "parent") {
        let linkedChildren: Array<{
          id: string;
          fullName: string;
          rollNo: string;
          classLabel: string;
        }> = [];
        let targetStudentId = "";

        if (activeRole === "student") {
          targetStudentId = scope.studentIds[0] ?? "";
        } else {
          const children = scope.studentIds.length
            ? await StudentProfileModel.find({
                _id: { $in: scope.studentIds },
                institutionId: auth.institutionId
              })
                .select("fullName rollNo classLabel currentGroupId")
                .lean()
            : [];
          linkedChildren = children.map((c) => ({
            id: String(c._id),
            fullName: c.fullName,
            rollNo: c.rollNo,
            classLabel: c.classLabel
          }));
          const requestedChild = typeof req.query.studentId === "string" ? req.query.studentId : "";
          if (requestedChild) {
            if (!OBJECT_ID_RE.test(requestedChild) || !scope.studentIds.includes(requestedChild)) {
              next(new AppError(403, "FORBIDDEN", "Not authorized to view this student's dashboard."));
              return;
            }
            targetStudentId = requestedChild;
          } else {
            targetStudentId = linkedChildren[0]?.id ?? "";
          }
        }

        if (!targetStudentId) {
          res.json({
            ...base,
            dashboard: {
              kind: activeRole,
              linkedChildren,
              selectedStudent: null,
              attendanceOverall: null,
              attendanceBySubject: [],
              publishedResults: [],
              todaySchedule: [],
              upcomingAssignments: [],
              leaveHistory: [],
              notices: []
            }
          });
          return;
        }

        const student = await StudentProfileModel.findOne({
          _id: targetStudentId,
          institutionId: auth.institutionId
        })
          .populate("currentGroupId", "label code")
          .lean();

        if (!student) {
          next(new AppError(404, "STUDENT_NOT_FOUND", "Student profile not found."));
          return;
        }

        const groupId = student.currentGroupId
          ? String((student.currentGroupId as unknown as { _id?: unknown })._id ?? student.currentGroupId)
          : undefined;

        const [
          attendanceOverall,
          subjectAttRows,
          publishedAssessments,
          todaySchedule,
          assignments,
          submissions,
          leaveHistory,
          notices
        ] = await Promise.all([
          computeAttendanceOverview(auth.institutionId, dateMatch, targetStudentId),
          AttendanceSessionModel.aggregate<{
            _id: mongoose.Types.ObjectId | null;
            present: number;
            late: number;
            absent: number;
            excused: number;
          }>([
            {
              $match: {
                institutionId: instObjId,
                status: { $ne: "cancelled" },
                "entries.studentId": toObjectId(targetStudentId)
              }
            },
            { $unwind: "$entries" },
            { $match: { "entries.studentId": toObjectId(targetStudentId) } },
            {
              $group: {
                _id: "$subjectId",
                present: { $sum: { $cond: [{ $eq: ["$entries.status", "present"] }, 1, 0] } },
                late: { $sum: { $cond: [{ $eq: ["$entries.status", "late"] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ["$entries.status", "absent"] }, 1, 0] } },
                excused: { $sum: { $cond: [{ $eq: ["$entries.status", "excused"] }, 1, 0] } }
              }
            }
          ]),
          groupId
            ? AssessmentModel.find({
                institutionId: auth.institutionId,
                groupId,
                status: "published"
              })
                .populate("subjectId", "name code")
                .sort({ date: -1 })
                .limit(12)
                .lean()
            : Promise.resolve([]),
          groupId
            ? TimetableEntryModel.find({
                institutionId: auth.institutionId,
                groupId,
                dayOfWeek: dow,
                status: "active"
              })
                .populate("subjectId", "name code")
                .sort({ startMinutes: 1 })
                .lean()
            : Promise.resolve([]),
          groupId
            ? AssignmentModel.find({
                institutionId: auth.institutionId,
                groupId,
                status: { $in: ["published", "closed"] }
              })
                .populate("subjectId", "name code")
                .sort({ dueDate: 1 })
                .limit(10)
                .lean()
            : Promise.resolve([]),
          SubmissionModel.find({
            institutionId: auth.institutionId,
            studentId: targetStudentId
          })
            .select("assignmentId status marksAwarded feedback")
            .lean(),
          LeaveRequestModel.find({
            institutionId: auth.institutionId,
            studentId: targetStudentId
          })
            .sort({ createdAt: -1 })
            .limit(8)
            .select("startDate endDate status reason reviewerComment")
            .lean(),
          NoticeModel.find({
            institutionId: auth.institutionId,
            status: "published",
            $or: [
              { audienceType: "institution" as const },
              { audienceType: "role" as const, audienceRole: activeRole },
              ...(groupId ? [{ audienceType: "group" as const, audienceId: groupId }] : [])
            ],
            $and: [{ $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gte: today } }] }]
          })
            .sort({ pinned: -1, createdAt: -1 })
            .limit(6)
            .select("title priority pinned createdAt")
            .lean()
        ]);

        const subjects = await SubjectModel.find({
          institutionId: auth.institutionId,
          _id: { $in: subjectAttRows.map((r) => r._id).filter(Boolean) }
        })
          .select("name code")
          .lean();
        const subjectMap = new Map(subjects.map((s) => [String(s._id), s]));
        const subMap = new Map(submissions.map((s) => [String(s.assignmentId), s]));

        res.json({
          ...base,
          dashboard: {
            kind: activeRole,
            linkedChildren,
            selectedStudent: {
              id: String(student._id),
              fullName: student.fullName,
              rollNo: student.rollNo,
              classLabel: student.classLabel,
              groupLabel:
                typeof student.currentGroupId === "object" && student.currentGroupId && "label" in student.currentGroupId
                  ? String((student.currentGroupId as unknown as { label: string }).label)
                  : student.classLabel
            },
            attendanceOverall,
            attendanceBySubject: subjectAttRows.map((r) => ({
              subjectId: r._id ? String(r._id) : null,
              subjectName: r._id ? subjectMap.get(String(r._id))?.name ?? "Subject" : "Daily register",
              present: r.present,
              late: r.late,
              absent: r.absent,
              excused: r.excused,
              percentage: pct(r.present + r.late, r.present + r.late + r.absent)
            })),
            publishedResults: publishedAssessments
              .map((a) => {
                const row = a.marks.find((m) => String(m.studentId) === targetStudentId);
                return {
                  assessmentId: String(a._id),
                  title: a.title,
                  subjectName:
                    typeof a.subjectId === "object" && a.subjectId && "name" in a.subjectId
                      ? String((a.subjectId as unknown as { name: string }).name)
                      : "Subject",
                  date: a.date,
                  maxMarks: a.maxMarks,
                  passingMarks: a.passingMarks,
                  marksObtained: row?.marksObtained ?? null,
                  attendanceState: row?.attendanceState ?? "not_assessed",
                  percentage:
                    row?.marksObtained !== undefined && row?.attendanceState === "present"
                      ? pct(row.marksObtained, a.maxMarks)
                      : null
                };
              })
              .filter((r) => r.marksObtained !== null || r.attendanceState !== "not_assessed"),
            todaySchedule,
            upcomingAssignments: assignments.map((a) => {
              const sub = subMap.get(String(a._id));
              return {
                id: String(a._id),
                title: a.title,
                subjectName:
                  typeof a.subjectId === "object" && a.subjectId && "name" in a.subjectId
                    ? String((a.subjectId as unknown as { name: string }).name)
                    : "Subject",
                dueDate: a.dueDate,
                maxMarks: a.maxMarks,
                submissionStatus: sub?.status ?? "pending",
                marksAwarded: sub?.marksAwarded ?? null
              };
            }),
            leaveHistory,
            notices
          }
        });
        return;
      }

      res.json({ ...base, dashboard: { kind: activeRole } });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createReportsRouter(): Router {
  const router = Router();
  router.use(requireAuth, requirePermission("workspace:read"));

  router.get("/:reportType", async (req, res, next) => {
    try {
      const auth = req.auth!;
      const scope = await resolveUserAcademicScope(auth);
      const reportType = Array.isArray(req.params.reportType)
        ? req.params.reportType[0]
        : req.params.reportType;
      const format = req.query.format === "csv" ? "csv" : "json";
      const dateMatch = buildDateFilter(req.query.from, req.query.to, "date");
      const isFamilyOrStudent = auth.roles.includes("student") || auth.roles.includes("parent");
      const isLeadership =
        auth.roles.includes("administrator") || auth.roles.includes("principal");

      let title = "";
      let headers: string[] = [];
      let rows: unknown[][] = [];

      if (reportType === "attendance-group") {
        if (isFamilyOrStudent) {
          next(new AppError(403, "FORBIDDEN", "Group attendance reports are staff-only."));
          return;
        }
        title = "Class / Batch Attendance Report";
        headers = ["Group", "Code", "Sessions", "Present", "Late", "Absent", "Excused", "Attendance %"];
        const data = await computeAttendanceByGroup(
          auth.institutionId,
          scope.isInstitutionWide ? undefined : scope.groupIds,
          dateMatch
        );
        rows = data.map((d) => [
          d.groupLabel,
          d.groupCode,
          d.sessionCount,
          d.present,
          d.late,
          d.absent,
          d.excused,
          d.percentage ?? "N/A"
        ]);
      } else if (reportType === "attendance-student") {
        const studentId = typeof req.query.studentId === "string" ? req.query.studentId : "";
        const targetIds = studentId
          ? [studentId]
          : scope.isInstitutionWide
            ? undefined
            : scope.studentIds;

        if (studentId && (!OBJECT_ID_RE.test(studentId) || (!scope.isInstitutionWide && !scope.studentIds.includes(studentId)))) {
          if (!scope.isStaffScoped) {
            next(new AppError(403, "FORBIDDEN", "Not authorized to view this student report."));
            return;
          }
          const st = await StudentProfileModel.findOne({
            _id: studentId,
            institutionId: auth.institutionId
          })
            .select("currentGroupId")
            .lean();
          if (!st || !st.currentGroupId || !scope.groupIds.includes(String(st.currentGroupId))) {
            next(new AppError(403, "FORBIDDEN", "Student is outside your assigned scope."));
            return;
          }
        }

        title = "Student Attendance Report";
        headers = ["Student", "Roll No", "Class / Batch", "Present", "Late", "Absent", "Excused", "Attendance %"];
        const instObjId = toObjectId(auth.institutionId);
        const pipeline: mongoose.PipelineStage[] = [
          { $match: { institutionId: instObjId, status: { $ne: "cancelled" }, ...dateMatch } },
          { $unwind: "$entries" }
        ];
        if (targetIds) {
          pipeline.push({ $match: { "entries.studentId": { $in: targetIds.map(toObjectId) } } });
        } else if (scope.isStaffScoped && !scope.isInstitutionWide) {
          pipeline.push({ $match: { groupId: { $in: scope.groupIds.map(toObjectId) } } });
        }
        pipeline.push({
          $group: {
            _id: "$entries.studentId",
            present: { $sum: { $cond: [{ $eq: ["$entries.status", "present"] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ["$entries.status", "late"] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ["$entries.status", "absent"] }, 1, 0] } },
            excused: { $sum: { $cond: [{ $eq: ["$entries.status", "excused"] }, 1, 0] } }
          }
        });
        const agg = await AttendanceSessionModel.aggregate<{
          _id: mongoose.Types.ObjectId;
          present: number;
          late: number;
          absent: number;
          excused: number;
        }>(pipeline);
        const profiles = await StudentProfileModel.find({
          _id: { $in: agg.map((a) => a._id) },
          institutionId: auth.institutionId
        })
          .select("fullName rollNo classLabel")
          .lean();
        const map = new Map(profiles.map((p) => [String(p._id), p]));
        rows = agg.map((a) => {
          const p = map.get(String(a._id));
          return [
            p?.fullName ?? "Student",
            p?.rollNo ?? "",
            p?.classLabel ?? "",
            a.present,
            a.late,
            a.absent,
            a.excused,
            pct(a.present + a.late, a.present + a.late + a.absent) ?? "N/A"
          ];
        });
      } else if (reportType === "results-published") {
        title = "Published Results Report";
        headers = ["Assessment", "Subject", "Date", "Student", "Roll No", "State", "Marks", "Max Marks", "Percentage"];
        const filter: Record<string, unknown> = {
          institutionId: auth.institutionId,
          status: "published"
        };
        if (!scope.isInstitutionWide) {
          filter.groupId = { $in: scope.groupIds };
        }
        const assessments = await AssessmentModel.find(filter)
          .populate("subjectId", "name")
          .populate("marks.studentId", "fullName rollNo")
          .sort({ date: -1 })
          .lean();
        for (const a of assessments) {
          const subjectName =
            typeof a.subjectId === "object" && a.subjectId && "name" in a.subjectId
              ? String((a.subjectId as unknown as { name: string }).name)
              : "";
          for (const m of a.marks) {
            const st = m.studentId as unknown as { _id?: unknown; fullName?: string; rollNo?: string };
            const sid = st && "_id" in st ? String(st._id) : String(m.studentId);
            if (!scope.isInstitutionWide && isFamilyOrStudent && !scope.studentIds.includes(sid)) {
              continue;
            }
            rows.push([
              a.title,
              subjectName,
              a.date,
              st?.fullName ?? "Student",
              st?.rollNo ?? "",
              m.attendanceState,
              m.marksObtained ?? "",
              a.maxMarks,
              m.marksObtained !== undefined && m.attendanceState === "present"
                ? (pct(m.marksObtained, a.maxMarks) ?? "N/A")
                : "N/A"
            ]);
          }
        }
      } else if (reportType === "performance-group") {
        if (isFamilyOrStudent) {
          next(new AppError(403, "FORBIDDEN", "Group performance comparisons are staff-only."));
          return;
        }
        title = "Class / Department Published Performance Report";
        headers = ["Group", "Published Assessments", "Graded Entries", "Average %", "Pass Rate %"];
        const data = await computePublishedPerformanceByGroup(
          auth.institutionId,
          scope.isInstitutionWide ? undefined : scope.groupIds
        );
        rows = data.map((d) => [
          d.groupLabel,
          d.assessmentCount,
          d.gradedEntries,
          d.averagePercentage,
          d.passRate ?? "N/A"
        ]);
      } else if (reportType === "assignments") {
        if (isFamilyOrStudent) {
          next(new AppError(403, "FORBIDDEN", "Cohort assignment reports are staff-only."));
          return;
        }
        title = "Assignment Completion Report";
        headers = ["Assignment", "Group", "Subject", "Due Date", "Status", "Eligible Students", "Submissions"];
        const filter: Record<string, unknown> = { institutionId: auth.institutionId };
        if (!scope.isInstitutionWide) filter.groupId = { $in: scope.groupIds };
        const assignments = await AssignmentModel.find(filter)
          .populate("groupId", "label")
          .populate("subjectId", "name")
          .sort({ dueDate: -1 })
          .lean();
        for (const a of assignments) {
          const gid =
            typeof a.groupId === "object" && a.groupId && "_id" in a.groupId
              ? String((a.groupId as unknown as { _id: unknown })._id)
              : String(a.groupId);
          const [eligible, submitted] = await Promise.all([
            StudentProfileModel.countDocuments({
              institutionId: auth.institutionId,
              currentGroupId: gid,
              status: "active"
            }),
            SubmissionModel.countDocuments({ institutionId: auth.institutionId, assignmentId: a._id })
          ]);
          rows.push([
            a.title,
            typeof a.groupId === "object" && a.groupId && "label" in a.groupId
              ? (a.groupId as unknown as { label: string }).label
              : "",
            typeof a.subjectId === "object" && a.subjectId && "name" in a.subjectId
              ? (a.subjectId as unknown as { name: string }).name
              : "",
            a.dueDate,
            a.status,
            eligible,
            submitted
          ]);
        }
      } else if (reportType === "leaves") {
        title = "Leave Management Report";
        headers = ["Student", "Roll No", "Start Date", "End Date", "Status"];
        const filter: Record<string, unknown> = { institutionId: auth.institutionId };
        if (!scope.isInstitutionWide) {
          if (isFamilyOrStudent) {
            filter.studentId = { $in: scope.studentIds };
          } else {
            const sts = await StudentProfileModel.find({
              institutionId: auth.institutionId,
              currentGroupId: { $in: scope.groupIds }
            })
              .select("_id")
              .lean();
            filter.studentId = { $in: sts.map((s) => s._id) };
          }
        }
        const leaves = await LeaveRequestModel.find(filter)
          .populate("studentId", "fullName rollNo")
          .sort({ startDate: -1 })
          .limit(200)
          .lean();
        rows = leaves.map((l) => {
          const st = l.studentId as unknown as { fullName?: string; rollNo?: string };
          return [st?.fullName ?? "Student", st?.rollNo ?? "", l.startDate, l.endDate, l.status];
        });
      } else if (reportType === "institution-summary") {
        if (!isLeadership) {
          next(new AppError(403, "FORBIDDEN", "Institution summary reports require leadership privileges."));
          return;
        }
        title = "Institutional Academic Summary";
        headers = ["Metric", "Value"];
        const [students, faculty, groups, subjects, publishedAssessments, att] = await Promise.all([
          StudentProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          FacultyProfileModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          AcademicGroupModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          SubjectModel.countDocuments({ institutionId: auth.institutionId, status: "active" }),
          AssessmentModel.countDocuments({ institutionId: auth.institutionId, status: "published" }),
          computeAttendanceOverview(auth.institutionId, dateMatch)
        ]);
        rows = [
          ["Active Students", students],
          ["Active Faculty", faculty],
          ["Active Classes / Batches", groups],
          ["Active Subjects", subjects],
          ["Published Assessments", publishedAssessments],
          ["Recorded Attendance Entries", att.totalRecorded],
          ["Overall Attendance %", att.percentage ?? "N/A"]
        ];
      } else {
        next(new AppError(404, "REPORT_NOT_FOUND", `Unknown report type: "${reportType}".`));
        return;
      }

      if (format === "csv") {
        const csv = buildCsv(headers, rows);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="scholia-${reportType}-${todayIso()}.csv"`);
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.send(csv);
        return;
      }

      res.json({
        reportType,
        title,
        generatedAt: new Date().toISOString(),
        metricDefinitions: METRIC_DEFINITIONS,
        headers,
        rows
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
