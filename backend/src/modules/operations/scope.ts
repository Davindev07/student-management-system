import type { AuthContext } from "../../middleware/auth.js";
import { hasPermission } from "../../config/rbac.js";
import {
  AcademicGroupModel,
  DepartmentModel,
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  TeachingAssignmentModel
} from "../core/models.js";

export interface ResolvedScope {
  institutionId: string;
  isInstitutionWide: boolean;
  isStaffScoped: boolean;
  departmentIds: string[];
  groupIds: string[];
  subjectIds: string[];
  studentIds: string[];
  facultyAssignmentPairs: Set<string>; // `${groupId}:${subjectId}`
}

/**
 * Resolves the exact set of departments, groups, subjects, and students an
 * authenticated user may access inside their own institution.
 * Used uniformly across Attendance, Timetable, Assessments, Assignments,
 * Leave, Notices, Calendar, Student Workspace, and Global Search.
 */
export async function resolveUserAcademicScope(auth: AuthContext): Promise<ResolvedScope> {
  const isInstitutionWide = hasPermission(auth.roles, "students:read_all");
  const deptSet = new Set<string>();
  const groupSet = new Set<string>();
  const subjectSet = new Set<string>();
  const studentSet = new Set<string>();
  const facultyAssignmentPairs = new Set<string>();

  if (auth.roles.includes("hod")) {
    const [depts, coordGroups] = await Promise.all([
      DepartmentModel.find({ institutionId: auth.institutionId, hodUserId: auth.userId })
        .select("_id")
        .lean(),
      AcademicGroupModel.find({ institutionId: auth.institutionId, coordinatorUserId: auth.userId })
        .select("_id")
        .lean()
    ]);
    for (const d of depts) deptSet.add(String(d._id));
    for (const g of coordGroups) groupSet.add(String(g._id));
    if (deptSet.size > 0) {
      const deptGroups = await AcademicGroupModel.find({
        institutionId: auth.institutionId,
        departmentId: { $in: Array.from(deptSet) }
      })
        .select("_id")
        .lean();
      for (const g of deptGroups) groupSet.add(String(g._id));
    }
  }

  if (auth.roles.includes("teacher")) {
    const assignments = await TeachingAssignmentModel.find({
      institutionId: auth.institutionId,
      teacherUserId: auth.userId,
      status: "active"
    })
      .select("groupId subjectId")
      .lean();
    for (const a of assignments) {
      const gid = String(a.groupId);
      const sid = String(a.subjectId);
      groupSet.add(gid);
      subjectSet.add(sid);
      facultyAssignmentPairs.add(`${gid}:${sid}`);
    }
  }

  if (auth.roles.includes("student")) {
    const profile = await StudentProfileModel.findOne({
      institutionId: auth.institutionId,
      userId: auth.userId
    })
      .select("_id currentGroupId departmentId")
      .lean();
    if (profile) {
      studentSet.add(String(profile._id));
      if (profile.currentGroupId) groupSet.add(String(profile.currentGroupId));
      if (profile.departmentId) deptSet.add(String(profile.departmentId));
    }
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

    if (links.length > 0) {
      const candidates = await StudentProfileModel.find({
        _id: { $in: links.map((l) => l.studentId) },
        institutionId: auth.institutionId
      })
        .select("_id isAdult currentGroupId departmentId")
        .lean();
      for (const st of candidates) {
        const link = links.find((l) => String(l.studentId) === String(st._id));
        if (!link) continue;
        const ok =
          st.isAdult && institution?.requireAdultGuardianConsent
            ? link.consentStatus === "granted"
            : link.consentStatus !== "revoked";
        if (!ok) continue;
        studentSet.add(String(st._id));
        if (st.currentGroupId) groupSet.add(String(st.currentGroupId));
        if (st.departmentId) deptSet.add(String(st.departmentId));
      }
    }
  }

  const isStaffScoped = auth.roles.includes("hod") || auth.roles.includes("teacher");

  return {
    institutionId: auth.institutionId,
    isInstitutionWide,
    isStaffScoped,
    departmentIds: Array.from(deptSet),
    groupIds: Array.from(groupSet),
    subjectIds: Array.from(subjectSet),
    studentIds: Array.from(studentSet),
    facultyAssignmentPairs
  };
}

export function canTeacherManagePair(
  auth: AuthContext,
  scope: ResolvedScope,
  groupId: string,
  subjectId?: string
): boolean {
  if (auth.roles.includes("administrator")) return true;
  if (!auth.roles.includes("teacher") && !auth.roles.includes("hod")) return false;
  if (subjectId && scope.facultyAssignmentPairs.has(`${groupId}:${subjectId}`)) return true;
  if (!subjectId && scope.groupIds.includes(groupId)) return true;
  return false;
}

export function canAccessStudent(
  scope: ResolvedScope,
  studentId: string,
  groupId?: string
): boolean {
  if (scope.isInstitutionWide) return true;
  if (scope.studentIds.includes(studentId)) return true;
  if (scope.isStaffScoped && groupId && scope.groupIds.includes(groupId)) return true;
  return false;
}

export function paramId(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function isDuplicateKey(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { code?: number }).code === 11000);
}
