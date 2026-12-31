import { randomBytes } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import type { PlatformRole } from "../src/config/rbac.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  AuditLogModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  InvitationModel,
  PasswordResetTokenModel,
  ProgrammeModel,
  SessionModel,
  StudentEnrollmentModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../src/modules/core/models.js";
import {
  AssessmentModel,
  AssignmentModel,
  AttendanceSessionModel,
  HolidayEventModel,
  LeaveRequestModel,
  MfaFactorModel,
  NoticeModel,
  SubmissionModel,
  TimetableEntryModel
} from "../src/modules/operations/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Owner-operated, dry-run-first account integration script for the existing
 * permanent Scholia Demo Academy (`code: "DEMO-ACADEMY"`) in `scholia_prod`.
 *
 * Purpose:
 * - Safely aligns the 6 exact permanent named accounts with the EXISTING
 *   DEMO-ACADEMY bulk dataset (zero duplicate seeding, zero new institutions):
 *     1. admin@scholia.example        — Administrator  (Scholia Demo Admin)
 *     2. ananya.mehta@scholia.example — Principal      (Dr. Ananya Mehta)
 *     3. rohan.shah@scholia.example   — HOD            (Rohan Shah)
 *     4. priya.desai@scholia.example  — Faculty        (Priya Desai)
 *     5. aarav.joshi@scholia.example  — Student        (Aarav Joshi)
 *     6. rajesh.joshi@scholia.example — Parent         (Rajesh Joshi)
 * - If any of the 5 non-admin fictional identities currently sit in MAIN:
 *     * Verifies they have ZERO academic/operational dependencies in MAIN first.
 *     * Moves only those exact accounts to DEMO-ACADEMY, preserving existing passwordHash.
 *     * Revokes affected sessions & deletes unused reset tokens.
 * - Rewires all DEMO-ACADEMY academic/operational references from the old
 *   incumbent demo account (e.g. `@demo-academy.scholia.local`) to the named account,
 *   and updates FacultyProfile `FAC-DEMO-001` & StudentProfile `DEMO-001` display details.
 * - Safely retires old incumbent demo accounts WITHOUT deleting them:
 *     * status = "inactive"
 *     * passwordHash replaced with random discarded secret (invalidates old exposed passwords)
 *     * active sessions revoked & unused reset tokens deleted
 * - Keeps the genuine owner account (`davinpatel.work@gmail.com`), its MFA,
 *   its sessions, and all MAIN institutional records strictly untouched.
 * - Preserves mandatory administrator TOTP MFA on `admin@scholia.example`.
 *
 * Usage (owner's private PowerShell, inside sms/backend/):
 *   $sec = Read-Host "Paste scholia_prod MONGODB_URI" -AsSecureString
 *   $env:MONGODB_URI = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
 *   npx tsx scripts/integrate-demo-academy-accounts.ts --dry-run
 *   npx tsx scripts/integrate-demo-academy-accounts.ts --confirm-integrate
 *   Remove-Item Env:MONGODB_URI
 *
 * Optional flags:
 *   --dry-run                    Inspect DB state, dependencies & plan (ZERO writes).
 *   --confirm-integrate          Execute the validated account integration.
 *   --rotate-demo-admin-password Set/regenerate password for admin@scholia.example (uses DEMO_ADMIN_PASSWORD if set, else CSPRNG).
 *   --rotate-non-admin           Regenerate passwords for the 5 non-admin DEMO-ACADEMY accounts too.
 *   --reset-old-admin-mfa        Only if an unauthorized factor exists on the RETIRED old demo admin.
 *   --allow-loopback-test        Allow 127.0.0.1 / localhost DBs for isolated automated verification.
 */

const DEMO_CODE = "DEMO-ACADEMY";
const MAIN_CODE = "MAIN";
const OWNER_PROTECTED_EMAIL = "davinpatel.work@gmail.com";

interface TargetAccountDef {
  key: "administrator" | "principal" | "hod" | "teacher" | "student" | "parent";
  email: string;
  fullName: string;
  role: PlatformRole;
  legacyEmail: string;
}

const TARGET_ACCOUNTS: readonly TargetAccountDef[] = [
  {
    key: "administrator",
    email: "admin@scholia.example",
    fullName: "Scholia Demo Admin",
    role: "administrator",
    legacyEmail: "admin@demo-academy.scholia.local"
  },
  {
    key: "principal",
    email: "ananya.mehta@scholia.example",
    fullName: "Dr. Ananya Mehta",
    role: "principal",
    legacyEmail: "principal@demo-academy.scholia.local"
  },
  {
    key: "hod",
    email: "rohan.shah@scholia.example",
    fullName: "Rohan Shah",
    role: "hod",
    legacyEmail: "hod@demo-academy.scholia.local"
  },
  {
    key: "teacher",
    email: "priya.desai@scholia.example",
    fullName: "Priya Desai",
    role: "teacher",
    legacyEmail: "teacher@demo-academy.scholia.local"
  },
  {
    key: "student",
    email: "aarav.joshi@scholia.example",
    fullName: "Aarav Joshi",
    role: "student",
    legacyEmail: "student@demo-academy.scholia.local"
  },
  {
    key: "parent",
    email: "rajesh.joshi@scholia.example",
    fullName: "Rajesh Joshi",
    role: "parent",
    legacyEmail: "parent@demo-academy.scholia.local"
  }
] as const;

function extractDbName(uri: string): string {
  try {
    return new URL(uri).pathname.replace(/^\//, "").split("?")[0] || "";
  } catch {
    return "";
  }
}

function assertSafeTarget(uri: string, allowLoopback: boolean): string {
  const dbName = extractDbName(uri);
  const forbidden = new Set(["studentDB", "scholia_staging", "admin", "local", "config", ""]);
  if (forbidden.has(dbName)) {
    throw new Error(`Safety stop: refusing forbidden or missing database "${dbName || "(empty)"}".`);
  }
  const isLoopback = uri.startsWith("mongodb://127.0.0.1:") || uri.startsWith("mongodb://localhost:");
  if (dbName === "scholia_prod") return dbName;
  if (isLoopback && allowLoopback) return dbName;
  throw new Error(
    `Safety stop: refusing database "${dbName}". Only "scholia_prod" is allowed (or loopback with --allow-loopback-test).`
  );
}

function generateStrongPassword(): string {
  return `${randomBytes(18).toString("base64url")}!A9`;
}

/**
 * Counts ALL academic/operational dependencies on a user inside a given institution.
 * Used as a hard safety gate before moving any account out of MAIN.
 */
async function countUserDependenciesInInstitution(
  institutionId: Types.ObjectId,
  userId: Types.ObjectId
): Promise<Record<string, number>> {
  const checks: Array<[string, Promise<number>]> = [
    ["departments.hodUserId", DepartmentModel.countDocuments({ institutionId, hodUserId: userId })],
    ["academicGroups.coordinatorUserId", AcademicGroupModel.countDocuments({ institutionId, coordinatorUserId: userId })],
    ["facultyProfiles.userId", FacultyProfileModel.countDocuments({ institutionId, userId })],
    ["teachingAssignments.teacherUserId", TeachingAssignmentModel.countDocuments({ institutionId, teacherUserId: userId })],
    ["studentProfiles.userId", StudentProfileModel.countDocuments({ institutionId, userId })],
    ["guardianLinks.guardianUserId", GuardianLinkModel.countDocuments({ institutionId, guardianUserId: userId })],
    ["guardianLinks.verifiedByUserId", GuardianLinkModel.countDocuments({ institutionId, verifiedByUserId: userId })],
    ["timetableEntries.teacherUserId", TimetableEntryModel.countDocuments({ institutionId, teacherUserId: userId })],
    ["attendanceSessions.recordedByUserId", AttendanceSessionModel.countDocuments({ institutionId, recordedByUserId: userId })],
    ["attendanceSessions.reviewedByUserId", AttendanceSessionModel.countDocuments({ institutionId, reviewedByUserId: userId })],
    ["assessments.createdByUserId", AssessmentModel.countDocuments({ institutionId, createdByUserId: userId })],
    ["assessments.reviewedByUserId", AssessmentModel.countDocuments({ institutionId, reviewedByUserId: userId })],
    [
      "assessments.correctionHistory.correctedByUserId",
      AssessmentModel.countDocuments({ institutionId, "correctionHistory.correctedByUserId": userId })
    ],
    ["assignments.createdByUserId", AssignmentModel.countDocuments({ institutionId, createdByUserId: userId })],
    ["submissions.submittedByUserId", SubmissionModel.countDocuments({ institutionId, submittedByUserId: userId })],
    ["submissions.reviewedByUserId", SubmissionModel.countDocuments({ institutionId, reviewedByUserId: userId })],
    ["leaveRequests.requestedByUserId", LeaveRequestModel.countDocuments({ institutionId, requestedByUserId: userId })],
    ["leaveRequests.reviewerUserId", LeaveRequestModel.countDocuments({ institutionId, reviewerUserId: userId })],
    ["notices.authorUserId", NoticeModel.countDocuments({ institutionId, authorUserId: userId })],
    ["invitations.createdByUserId", InvitationModel.countDocuments({ institutionId, createdByUserId: userId })],
    ["invitations.acceptedUserId", InvitationModel.countDocuments({ institutionId, acceptedUserId: userId })]
  ];

  const nonZero: Record<string, number> = {};
  const results = await Promise.all(checks.map(async ([k, p]) => [k, await p] as const));
  for (const [k, count] of results) {
    if (count > 0) nonZero[k] = count;
  }
  return nonZero;
}

/**
 * Rewires all DEMO-ACADEMY academic/operational references from oldUserId -> newUserId.
 * Never mutates historical AuditLog documents (append-only integrity).
 * Handles GuardianLink unique constraint and Notice.readByUserIds without path conflicts.
 */
async function rewireDemoReferences(
  demoInstId: Types.ObjectId,
  oldUserId: Types.ObjectId,
  newUserId: Types.ObjectId
): Promise<Record<string, number>> {
  if (String(oldUserId) === String(newUserId)) return {};

  const updates: Array<[string, number]> = [];
  const add = (label: string, count: number | undefined) => {
    if (count && count > 0) updates.push([label, count]);
  };

  add("departments.hodUserId", (await DepartmentModel.updateMany({ institutionId: demoInstId, hodUserId: oldUserId }, { $set: { hodUserId: newUserId } })).modifiedCount);
  add("academicGroups.coordinatorUserId", (await AcademicGroupModel.updateMany({ institutionId: demoInstId, coordinatorUserId: oldUserId }, { $set: { coordinatorUserId: newUserId } })).modifiedCount);
  add("facultyProfiles.userId", (await FacultyProfileModel.updateMany({ institutionId: demoInstId, userId: oldUserId }, { $set: { userId: newUserId } })).modifiedCount);
  add("teachingAssignments.teacherUserId", (await TeachingAssignmentModel.updateMany({ institutionId: demoInstId, teacherUserId: oldUserId }, { $set: { teacherUserId: newUserId } })).modifiedCount);
  add("studentProfiles.userId", (await StudentProfileModel.updateMany({ institutionId: demoInstId, userId: oldUserId }, { $set: { userId: newUserId } })).modifiedCount);

  // GuardianLink unique index: { institutionId, guardianUserId, studentId }
  const oldLinks = await GuardianLinkModel.find({ institutionId: demoInstId, guardianUserId: oldUserId }).lean();
  let glRewired = 0;
  for (const link of oldLinks) {
    const dup = await GuardianLinkModel.findOne({
      institutionId: demoInstId,
      guardianUserId: newUserId,
      studentId: link.studentId
    }).lean();
    if (!dup) {
      await GuardianLinkModel.updateOne({ _id: link._id }, { $set: { guardianUserId: newUserId } });
      glRewired++;
    }
  }
  add("guardianLinks.guardianUserId", glRewired);
  add("guardianLinks.verifiedByUserId", (await GuardianLinkModel.updateMany({ institutionId: demoInstId, verifiedByUserId: oldUserId }, { $set: { verifiedByUserId: newUserId } })).modifiedCount);

  add("timetableEntries.teacherUserId", (await TimetableEntryModel.updateMany({ institutionId: demoInstId, teacherUserId: oldUserId }, { $set: { teacherUserId: newUserId } })).modifiedCount);
  add("attendanceSessions.recordedByUserId", (await AttendanceSessionModel.updateMany({ institutionId: demoInstId, recordedByUserId: oldUserId }, { $set: { recordedByUserId: newUserId } })).modifiedCount);
  add("attendanceSessions.reviewedByUserId", (await AttendanceSessionModel.updateMany({ institutionId: demoInstId, reviewedByUserId: oldUserId }, { $set: { reviewedByUserId: newUserId } })).modifiedCount);
  add("assessments.createdByUserId", (await AssessmentModel.updateMany({ institutionId: demoInstId, createdByUserId: oldUserId }, { $set: { createdByUserId: newUserId } })).modifiedCount);
  add("assessments.reviewedByUserId", (await AssessmentModel.updateMany({ institutionId: demoInstId, reviewedByUserId: oldUserId }, { $set: { reviewedByUserId: newUserId } })).modifiedCount);
  add(
    "assessments.correctionHistory.correctedByUserId",
    (
      await AssessmentModel.updateMany(
        { institutionId: demoInstId, "correctionHistory.correctedByUserId": oldUserId },
        { $set: { "correctionHistory.$[elem].correctedByUserId": newUserId } },
        { arrayFilters: [{ "elem.correctedByUserId": oldUserId }] }
      )
    ).modifiedCount
  );
  add("assignments.createdByUserId", (await AssignmentModel.updateMany({ institutionId: demoInstId, createdByUserId: oldUserId }, { $set: { createdByUserId: newUserId } })).modifiedCount);
  add("submissions.submittedByUserId", (await SubmissionModel.updateMany({ institutionId: demoInstId, submittedByUserId: oldUserId }, { $set: { submittedByUserId: newUserId } })).modifiedCount);
  add("submissions.reviewedByUserId", (await SubmissionModel.updateMany({ institutionId: demoInstId, reviewedByUserId: oldUserId }, { $set: { reviewedByUserId: newUserId } })).modifiedCount);
  add("leaveRequests.requestedByUserId", (await LeaveRequestModel.updateMany({ institutionId: demoInstId, requestedByUserId: oldUserId }, { $set: { requestedByUserId: newUserId } })).modifiedCount);
  add("leaveRequests.reviewerUserId", (await LeaveRequestModel.updateMany({ institutionId: demoInstId, reviewerUserId: oldUserId }, { $set: { reviewerUserId: newUserId } })).modifiedCount);
  add("notices.authorUserId", (await NoticeModel.updateMany({ institutionId: demoInstId, authorUserId: oldUserId }, { $set: { authorUserId: newUserId } })).modifiedCount);

  // Separate $addToSet and $pull on readByUserIds to avoid MongoDB path conflict
  const readAdd = await NoticeModel.updateMany(
    { institutionId: demoInstId, readByUserIds: oldUserId },
    { $addToSet: { readByUserIds: newUserId } }
  );
  await NoticeModel.updateMany(
    { institutionId: demoInstId, readByUserIds: oldUserId },
    { $pull: { readByUserIds: oldUserId } }
  );
  add("notices.readByUserIds", readAdd.modifiedCount);

  add("invitations.createdByUserId", (await InvitationModel.updateMany({ institutionId: demoInstId, createdByUserId: oldUserId }, { $set: { createdByUserId: newUserId } })).modifiedCount);
  add("invitations.acceptedUserId", (await InvitationModel.updateMany({ institutionId: demoInstId, acceptedUserId: oldUserId }, { $set: { acceptedUserId: newUserId } })).modifiedCount);

  return Object.fromEntries(updates);
}

/**
 * Resolves the current incumbent user in DEMO-ACADEMY holding each role slot.
 */
async function resolveDemoIncumbent(
  demoInstId: Types.ObjectId,
  def: TargetAccountDef,
  targetEmail: string
): Promise<InstanceType<typeof UserModel> | null> {
  const byLegacy = await UserModel.findOne({ institutionId: demoInstId, email: def.legacyEmail });
  if (byLegacy && byLegacy.email !== targetEmail) return byLegacy;

  if (def.key === "hod") {
    const csDept = await DepartmentModel.findOne({ institutionId: demoInstId, code: "CS" }).lean();
    if (csDept?.hodUserId) {
      const u = await UserModel.findOne({ _id: csDept.hodUserId, institutionId: demoInstId });
      if (u && u.email !== targetEmail) return u;
    }
  } else if (def.key === "teacher") {
    const fac = await FacultyProfileModel.findOne({ institutionId: demoInstId, employeeCode: "FAC-DEMO-001" }).lean();
    if (fac?.userId) {
      const u = await UserModel.findOne({ _id: fac.userId, institutionId: demoInstId });
      if (u && u.email !== targetEmail) return u;
    }
  } else if (def.key === "student") {
    const stu = await StudentProfileModel.findOne({ institutionId: demoInstId, rollNo: "DEMO-001" }).lean();
    if (stu?.userId) {
      const u = await UserModel.findOne({ _id: stu.userId, institutionId: demoInstId });
      if (u && u.email !== targetEmail) return u;
    }
  } else if (def.key === "parent") {
    const stu = await StudentProfileModel.findOne({ institutionId: demoInstId, rollNo: "DEMO-001" }).lean();
    if (stu) {
      const link = await GuardianLinkModel.findOne({
        institutionId: demoInstId,
        studentId: stu._id,
        status: "active"
      }).lean();
      if (link) {
        const u = await UserModel.findOne({ _id: link.guardianUserId, institutionId: demoInstId });
        if (u && u.email !== targetEmail) return u;
      }
    }
  } else if (def.key === "principal") {
    const principals = await UserModel.find({
      institutionId: demoInstId,
      roles: "principal",
      email: { $ne: targetEmail }
    });
    if (principals.length === 1) return principals[0];
  } else if (def.key === "administrator") {
    const admins = await UserModel.find({
      institutionId: demoInstId,
      roles: "administrator",
      status: "active",
      email: { $ne: targetEmail }
    });
    if (admins.length === 1) return admins[0];
  }

  return null;
}

async function getDatasetCounts(demoInstId: Types.ObjectId): Promise<Record<string, number>> {
  const [
    academicYears,
    departments,
    programmes,
    semesters,
    academicGroups,
    subjects,
    facultyProfiles,
    teachingAssignments,
    students,
    enrollments,
    guardianLinks,
    timetableEntries,
    attendanceSessions,
    attAgg,
    assessments,
    marksAgg,
    assignments,
    submissions,
    leaveRequests,
    notices,
    calendarEvents
  ] = await Promise.all([
    AcademicYearModel.countDocuments({ institutionId: demoInstId }),
    DepartmentModel.countDocuments({ institutionId: demoInstId }),
    ProgrammeModel.countDocuments({ institutionId: demoInstId }),
    AcademicGroupModel.countDocuments({ institutionId: demoInstId, kind: { $in: ["semester", "standard"] } }),
    AcademicGroupModel.countDocuments({ institutionId: demoInstId, kind: { $in: ["batch", "section"] } }),
    SubjectModel.countDocuments({ institutionId: demoInstId }),
    FacultyProfileModel.countDocuments({ institutionId: demoInstId }),
    TeachingAssignmentModel.countDocuments({ institutionId: demoInstId }),
    StudentProfileModel.countDocuments({ institutionId: demoInstId }),
    StudentEnrollmentModel.countDocuments({ institutionId: demoInstId }),
    GuardianLinkModel.countDocuments({ institutionId: demoInstId }),
    TimetableEntryModel.countDocuments({ institutionId: demoInstId }),
    AttendanceSessionModel.countDocuments({ institutionId: demoInstId }),
    AttendanceSessionModel.aggregate<{ total: number }>([
      { $match: { institutionId: demoInstId } },
      { $project: { n: { $size: { $ifNull: ["$entries", []] } } } },
      { $group: { _id: null, total: { $sum: "$n" } } }
    ]),
    AssessmentModel.countDocuments({ institutionId: demoInstId }),
    AssessmentModel.aggregate<{ total: number }>([
      { $match: { institutionId: demoInstId } },
      { $project: { n: { $size: { $ifNull: ["$marks", []] } } } },
      { $group: { _id: null, total: { $sum: "$n" } } }
    ]),
    AssignmentModel.countDocuments({ institutionId: demoInstId }),
    SubmissionModel.countDocuments({ institutionId: demoInstId }),
    LeaveRequestModel.countDocuments({ institutionId: demoInstId }),
    NoticeModel.countDocuments({ institutionId: demoInstId }),
    HolidayEventModel.countDocuments({ institutionId: demoInstId })
  ]);

  return {
    academicYears,
    departments,
    programmes,
    semesters,
    academicGroups,
    subjects,
    facultyProfiles,
    teachingAssignments,
    students,
    enrollments,
    guardianLinks,
    timetableEntries,
    attendanceSessions,
    attendanceRecords: attAgg[0]?.total ?? 0,
    assessments,
    marksRecords: marksAgg[0]?.total ?? 0,
    assignments,
    submissions,
    leaveRequests,
    notices,
    calendarEvents
  };
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run") || !args.includes("--confirm-integrate");
  const confirmed = args.includes("--confirm-integrate");
  const rotateDemoAdminPassword = args.includes("--rotate-demo-admin-password");
  const rotateNonAdmin = args.includes("--rotate-non-admin");
  const resetOldAdminMfa = args.includes("--reset-old-admin-mfa");
  const allowLoopback = args.includes("--allow-loopback-test");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("Missing MONGODB_URI environment variable.");
  const dbName = assertSafeTarget(uri, allowLoopback);

  const customAdminPassword = process.env.DEMO_ADMIN_PASSWORD?.trim();
  if (customAdminPassword && customAdminPassword.length < 12) {
    throw new Error("DEMO_ADMIN_PASSWORD must be at least 12 characters.");
  }

  if (!dryRun && !confirmed) {
    throw new Error("Safety stop: pass --confirm-integrate explicitly to apply changes.");
  }

  await mongoose.connect(uri);
  try {
    const demoInst = await InstitutionModel.findOne({ code: DEMO_CODE }).lean();
    if (!demoInst) {
      throw new Error(`Institution "${DEMO_CODE}" not found in "${dbName}". Aborting — will not create a duplicate institution.`);
    }
    if (demoInst.isSandbox === true || demoInst.sandboxExpiresAt) {
      throw new Error(`Safety stop: "${DEMO_CODE}" appears flagged as an expiring sandbox. Aborting.`);
    }

    const mainInst = await InstitutionModel.findOne({ code: MAIN_CODE }).lean();
    const ownerUser = mainInst
      ? await UserModel.findOne({ institutionId: mainInst._id, email: OWNER_PROTECTED_EMAIL })
          .select("_id email roles status")
          .lean()
      : null;

    const allInsts = await InstitutionModel.find({}).select("_id code name isSandbox").lean();
    const instById = new Map(allInsts.map((i) => [String(i._id), i]));

    // 1. Inspect every target identity, incumbent, MAIN dependency & MFA status
    const planItems: Array<{
      def: TargetAccountDef;
      action:
        | "reuse_existing_demo"
        | "create_demo_admin"
        | "move_from_main"
        | "create_missing_in_demo"
        | "conflict";
      reason: string;
      targetUser: InstanceType<typeof UserModel> | null;
      incumbentUser: InstanceType<typeof UserModel> | null;
      mainDependencies: Record<string, number>;
      mfaEnabledOnTarget: boolean;
      mfaEnabledOnIncumbent: boolean;
    }> = [];

    for (const def of TARGET_ACCOUNTS) {
      if (def.email === OWNER_PROTECTED_EMAIL) {
        throw new Error("Safety stop: protected owner email cannot be targeted.");
      }

      const matches = await UserModel.find({ email: def.email });
      const inDemo = matches.find((u) => String(u.institutionId) === String(demoInst._id)) ?? null;
      const inMain = mainInst
        ? matches.find((u) => String(u.institutionId) === String(mainInst._id)) ?? null
        : null;
      const inOther = matches.filter(
        (u) =>
          String(u.institutionId) !== String(demoInst._id) &&
          (!mainInst || String(u.institutionId) !== String(mainInst._id))
      );

      const incumbent = await resolveDemoIncumbent(demoInst._id, def, def.email);
      const incumbentMfa = incumbent
        ? Boolean(await MfaFactorModel.exists({ userId: incumbent._id, enabled: true }))
        : false;

      if (inOther.length > 0) {
        const names = inOther
          .map((u) => instById.get(String(u.institutionId))?.code ?? String(u.institutionId))
          .join(", ");
        planItems.push({
          def,
          action: "conflict",
          reason: `Email exists in unexpected institution(s): ${names}. Refusing to modify.`,
          targetUser: null,
          incumbentUser: incumbent,
          mainDependencies: {},
          mfaEnabledOnTarget: false,
          mfaEnabledOnIncumbent: incumbentMfa
        });
        continue;
      }

      if (def.key === "administrator" && inMain) {
        planItems.push({
          def,
          action: "conflict",
          reason: `Refusing to move administrator account "${def.email}" out of ${MAIN_CODE}.`,
          targetUser: null,
          incumbentUser: incumbent,
          mainDependencies: {},
          mfaEnabledOnTarget: Boolean(await MfaFactorModel.exists({ userId: inMain._id, enabled: true })),
          mfaEnabledOnIncumbent: incumbentMfa
        });
        continue;
      }

      if (inDemo && inMain) {
        planItems.push({
          def,
          action: "conflict",
          reason: `Duplicate "${def.email}" exists in BOTH ${MAIN_CODE} and ${DEMO_CODE}. Resolve ambiguity manually before proceeding.`,
          targetUser: inDemo,
          incumbentUser: incumbent,
          mainDependencies: await countUserDependenciesInInstitution(mainInst!._id, inMain._id),
          mfaEnabledOnTarget: Boolean(await MfaFactorModel.exists({ userId: inDemo._id, enabled: true })),
          mfaEnabledOnIncumbent: incumbentMfa
        });
        continue;
      }

      if (inDemo) {
        const targetMfa = Boolean(await MfaFactorModel.exists({ userId: inDemo._id, enabled: true }));
        planItems.push({
          def,
          action: "reuse_existing_demo",
          reason: incumbent
            ? `Already in ${DEMO_CODE}; will ensure references from "${incumbent.email}" are wired and retire old incumbent.`
            : `Already integrated in ${DEMO_CODE}.`,
          targetUser: inDemo,
          incumbentUser: incumbent,
          mainDependencies: {},
          mfaEnabledOnTarget: targetMfa,
          mfaEnabledOnIncumbent: incumbentMfa
        });
        continue;
      }

      if (inMain && mainInst) {
        const deps = await countUserDependenciesInInstitution(mainInst._id, inMain._id);
        const targetMfa = Boolean(await MfaFactorModel.exists({ userId: inMain._id, enabled: true }));
        if (Object.keys(deps).length > 0) {
          planItems.push({
            def,
            action: "conflict",
            reason: `Account "${def.email}" has active academic/operational dependencies in ${MAIN_CODE}. Refusing blind migration.`,
            targetUser: inMain,
            incumbentUser: incumbent,
            mainDependencies: deps,
            mfaEnabledOnTarget: targetMfa,
            mfaEnabledOnIncumbent: incumbentMfa
          });
        } else {
          planItems.push({
            def,
            action: "move_from_main",
            reason: `Zero dependencies in ${MAIN_CODE}; safe to reassign to ${DEMO_CODE}, preserve passwordHash, revoke sessions, and rewire DEMO-ACADEMY links${incumbent ? ` from "${incumbent.email}"` : ""}.`,
            targetUser: inMain,
            incumbentUser: incumbent,
            mainDependencies: {},
            mfaEnabledOnTarget: targetMfa,
            mfaEnabledOnIncumbent: incumbentMfa
          });
        }
        continue;
      }

      planItems.push({
        def,
        action: def.key === "administrator" ? "create_demo_admin" : "create_missing_in_demo",
        reason: incumbent
          ? `Not present in ${MAIN_CODE} or ${DEMO_CODE}; will create in ${DEMO_CODE}, rewire links from "${incumbent.email}", and retire old incumbent.`
          : `Not present anywhere; will create in ${DEMO_CODE}.`,
        targetUser: null,
        incumbentUser: incumbent,
        mainDependencies: {},
        mfaEnabledOnTarget: false,
        mfaEnabledOnIncumbent: incumbentMfa
      });
    }

    const datasetCounts = await getDatasetCounts(demoInst._id);
    const hasConflicts = planItems.some((p) => p.action === "conflict");
    const ownerMfaEnabled = ownerUser
      ? Boolean(await MfaFactorModel.exists({ userId: ownerUser._id, enabled: true }))
      : null;

    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            status: hasConflicts ? "DRY_RUN_BLOCKED_CONFLICTS" : "DRY_RUN_READY",
            database: dbName,
            demoInstitution: {
              id: String(demoInst._id),
              code: demoInst.code,
              name: demoInst.name,
              isSandbox: Boolean(demoInst.isSandbox),
              hasExpiry: Boolean(demoInst.sandboxExpiresAt)
            },
            ownerProtection: {
              mainInstitutionFound: Boolean(mainInst),
              ownerEmail: OWNER_PROTECTED_EMAIL,
              ownerFoundInMain: Boolean(ownerUser),
              ownerMfaEnabled,
              untouched: true
            },
            existingDatasetCounts: datasetCounts,
            accountPlan: planItems.map((p) => ({
              role: p.def.role,
              targetEmail: p.def.email,
              action: p.action,
              reason: p.reason,
              currentIncumbentInDemo: p.incumbentUser?.email ?? null,
              currentIncumbentStatus: p.incumbentUser?.status ?? null,
              mfaEnabledOnTarget: p.mfaEnabledOnTarget,
              mfaEnabledOnIncumbent: p.mfaEnabledOnIncumbent,
              ...(Object.keys(p.mainDependencies).length > 0 ? { mainDependencies: p.mainDependencies } : {})
            })),
            safetyNote:
              "DRY RUN made ZERO writes. Review every planned action above, then re-run with --confirm-integrate."
          },
          null,
          2
        )
      );
      if (hasConflicts) process.exitCode = 2;
      return;
    }

    if (hasConflicts) {
      const details = planItems
        .filter((p) => p.action === "conflict")
        .map((p) => `${p.def.email}: ${p.reason}${Object.keys(p.mainDependencies).length ? ` ${JSON.stringify(p.mainDependencies)}` : ""}`)
        .join(" | ");
      throw new Error(`Safety stop due to conflicts (zero changes applied): ${details}`);
    }

    // 2. Apply validated integration
    const now = new Date();
    const results: Array<{
      role: PlatformRole;
      email: string;
      action: string;
      passwordStatus: "preserved" | "created" | "rotated";
      temporaryPassword?: string;
      retiredIncumbent: string | null;
      retiredIncumbentSessionsRevoked: number;
      rewiredReferences: Record<string, number>;
      mfaEnrollmentRequired: boolean;
      mfaNote?: string;
    }> = [];

    for (const item of planItems) {
      let activeUser = item.targetUser;
      let passwordStatus: "preserved" | "created" | "rotated" = "preserved";
      let temporaryPassword: string | undefined;

      if (item.action === "create_demo_admin" || item.action === "create_missing_in_demo") {
        const chosenPassword =
          item.def.key === "administrator" && customAdminPassword
            ? customAdminPassword
            : generateStrongPassword();
        const passwordHash = await hashPassword(chosenPassword);
        activeUser = await UserModel.create({
          institutionId: demoInst._id,
          email: item.def.email,
          fullName: item.def.fullName,
          passwordHash,
          roles: [item.def.role],
          status: "active",
          mustChangePassword: false,
          passwordChangedAt: now
        });
        passwordStatus = "created";
        if (!(item.def.key === "administrator" && customAdminPassword)) {
          temporaryPassword = chosenPassword;
        }
      } else if (item.action === "move_from_main" && activeUser && mainInst) {
        // Move institutionId cleanly WITHOUT reading passwordHash into memory.
        const updateSet: Record<string, unknown> = {
          institutionId: demoInst._id,
          fullName: item.def.fullName,
          roles: [item.def.role],
          status: "active"
        };
        if (rotateNonAdmin) {
          const nextPwd = generateStrongPassword();
          updateSet.passwordHash = await hashPassword(nextPwd);
          updateSet.passwordChangedAt = now;
          passwordStatus = "rotated";
          temporaryPassword = nextPwd;
        }
        await UserModel.updateOne(
          { _id: activeUser._id, institutionId: mainInst._id },
          { $set: updateSet }
        );
        // Immediately revoke any sessions and reset tokens from MAIN
        await SessionModel.updateMany(
          { userId: activeUser._id, revokedAt: { $exists: false } },
          { $set: { revokedAt: now } }
        );
        await PasswordResetTokenModel.deleteMany({
          userId: activeUser._id,
          usedAt: { $exists: false }
        });
      } else if (item.action === "reuse_existing_demo" && activeUser) {
        const updateSet: Record<string, unknown> = {
          fullName: item.def.fullName,
          roles: [item.def.role],
          status: "active"
        };
        let shouldRevoke = false;
        if (item.def.key === "administrator" && rotateDemoAdminPassword) {
          const nextPwd = customAdminPassword || generateStrongPassword();
          updateSet.passwordHash = await hashPassword(nextPwd);
          updateSet.passwordChangedAt = now;
          passwordStatus = "rotated";
          shouldRevoke = true;
          if (!customAdminPassword) temporaryPassword = nextPwd;
        } else if (item.def.key !== "administrator" && rotateNonAdmin) {
          const nextPwd = generateStrongPassword();
          updateSet.passwordHash = await hashPassword(nextPwd);
          updateSet.passwordChangedAt = now;
          passwordStatus = "rotated";
          shouldRevoke = true;
          temporaryPassword = nextPwd;
        }
        await UserModel.updateOne(
          { _id: activeUser._id, institutionId: demoInst._id },
          { $set: updateSet }
        );
        if (shouldRevoke) {
          await SessionModel.updateMany(
            { userId: activeUser._id, revokedAt: { $exists: false } },
            { $set: { revokedAt: now } }
          );
          await PasswordResetTokenModel.deleteMany({
            userId: activeUser._id,
            usedAt: { $exists: false }
          });
        }
      }

      if (!activeUser) {
        throw new Error(`Internal error: failed to resolve active user for ${item.def.email}.`);
      }

      // Rewire all DEMO-ACADEMY academic/operational references from old incumbent
      let rewiredReferences: Record<string, number> = {};
      let retiredIncumbent: string | null = null;
      let retiredIncumbentSessionsRevoked = 0;
      let mfaNote: string | undefined;

      if (item.incumbentUser && String(item.incumbentUser._id) !== String(activeUser._id)) {
        rewiredReferences = await rewireDemoReferences(
          demoInst._id,
          item.incumbentUser._id,
          activeUser._id
        );

        // Safely retire old incumbent (NO deletion): deactivate + invalidate password + revoke sessions
        const discardedHash = await hashPassword(randomBytes(32).toString("base64url"));
        await UserModel.updateOne(
          { _id: item.incumbentUser._id, institutionId: demoInst._id },
          {
            $set: {
              status: "inactive",
              passwordHash: discardedHash,
              passwordChangedAt: now
            }
          }
        );
        const revRes = await SessionModel.updateMany(
          { userId: item.incumbentUser._id, revokedAt: { $exists: false } },
          { $set: { revokedAt: now } }
        );
        await PasswordResetTokenModel.deleteMany({
          userId: item.incumbentUser._id,
          usedAt: { $exists: false }
        });
        retiredIncumbent = item.incumbentUser.email;
        retiredIncumbentSessionsRevoked = revRes.modifiedCount ?? 0;

        if (item.mfaEnabledOnIncumbent && item.def.key === "administrator") {
          if (resetOldAdminMfa) {
            await MfaFactorModel.deleteOne({ userId: item.incumbentUser._id, institutionId: demoInst._id });
            mfaNote = "Retired old demo admin MFA factor deleted per --reset-old-admin-mfa.";
          } else {
            mfaNote = "Retired old demo admin account still has an MFA factor (account is inactive & password-invalidated so it cannot log in).";
          }
        }
      }

      // Keep FacultyProfile `FAC-DEMO-001` & StudentProfile `DEMO-001` names/emails consistent
      if (item.def.key === "teacher") {
        await FacultyProfileModel.updateOne(
          { institutionId: demoInst._id, employeeCode: "FAC-DEMO-001" },
          { $set: { userId: activeUser._id, fullName: item.def.fullName, email: item.def.email } }
        );
      } else if (item.def.key === "student") {
        await StudentProfileModel.updateOne(
          { institutionId: demoInst._id, rollNo: "DEMO-001" },
          { $set: { userId: activeUser._id, fullName: item.def.fullName, email: item.def.email } }
        );
      } else if (item.def.key === "hod") {
        await DepartmentModel.updateOne(
          { institutionId: demoInst._id, code: "CS" },
          { $set: { hodUserId: activeUser._id } }
        );
      } else if (item.def.key === "parent") {
        const stu = await StudentProfileModel.findOne({ institutionId: demoInst._id, rollNo: "DEMO-001" }).lean();
        if (stu) {
          const demoAdminEntry = results.find((r) => r.role === "administrator");
          const demoAdminUser = demoAdminEntry
            ? await UserModel.findOne({ institutionId: demoInst._id, email: demoAdminEntry.email }).lean()
            : null;
          const existingLink = await GuardianLinkModel.findOne({
            institutionId: demoInst._id,
            guardianUserId: activeUser._id,
            studentId: stu._id
          });
          if (!existingLink && demoAdminUser) {
            await GuardianLinkModel.create({
              institutionId: demoInst._id,
              guardianUserId: activeUser._id,
              studentId: stu._id,
              relationship: "father",
              consentStatus: stu.isAdult ? "granted" : "not_required",
              status: "active",
              verifiedByUserId: demoAdminUser._id
            });
          } else if (existingLink && existingLink.status !== "active") {
            existingLink.status = "active";
            existingLink.consentStatus = stu.isAdult ? "granted" : "not_required";
            existingLink.revokedAt = undefined;
            await existingLink.save();
          }
        }
      }

      const targetHasMfa = Boolean(await MfaFactorModel.exists({ userId: activeUser._id, enabled: true }));
      results.push({
        role: item.def.role,
        email: item.def.email,
        action: item.action,
        passwordStatus,
        ...(temporaryPassword ? { temporaryPassword } : {}),
        retiredIncumbent,
        retiredIncumbentSessionsRevoked,
        rewiredReferences,
        mfaEnrollmentRequired: item.def.key === "administrator" && !targetHasMfa,
        ...(mfaNote ? { mfaNote } : {})
      });
    }

    // 3. Verify CS AcademicGroup coordinator points to Priya Desai
    const priyaUser = await UserModel.findOne({ institutionId: demoInst._id, email: "priya.desai@scholia.example" }).lean();
    if (priyaUser) {
      await AcademicGroupModel.updateOne(
        { institutionId: demoInst._id, code: "SEM3-A" },
        { $set: { coordinatorUserId: priyaUser._id } }
      );
    }

    // 4. Record redacted append-only audit entry strictly inside DEMO-ACADEMY
    await AuditLogModel.create({
      institutionId: demoInst._id,
      actorRoles: ["owner_cli"],
      action: "security.demo_academy_accounts_integrated",
      resourceType: "Institution",
      resourceId: String(demoInst._id),
      outcome: "success",
      metadata: {
        accountsIntegrated: results.map((r) => ({ role: r.role, action: r.action, retired: Boolean(r.retiredIncumbent) })),
        mainOwnerUntouched: true
      }
    });

    const afterCounts = await getDatasetCounts(demoInst._id);

    console.log(
      JSON.stringify(
        {
          status: "INTEGRATION_COMPLETE",
          database: dbName,
          loginUrl: "https://scholia-os.vercel.app/login",
          demoInstitution: {
            id: String(demoInst._id),
            code: demoInst.code,
            name: demoInst.name,
            permanent: true,
            isSandbox: false
          },
          ownerProtection: {
            ownerEmail: OWNER_PROTECTED_EMAIL,
            ownerFoundInMain: Boolean(ownerUser),
            ownerMfaEnabled,
            untouched: true
          },
          datasetCountsAfter: afterCounts,
          accounts: results,
          securityNote:
            "Save any newly created/rotated temporaryPassword values in your private password manager immediately, clear terminal history, and never paste passwords into chat. Sign in as admin@scholia.example at https://scholia-os.vercel.app/login to enroll mandatory TOTP MFA."
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("DEMO-ACADEMY account integration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
