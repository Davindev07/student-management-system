import { createHash, randomBytes } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import {
  AcademicGroupModel,
  AcademicYearModel,
  AuditLogModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  InvitationModel,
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
 * Owner-operated isolated demonstration institution provisioner & seeder for production (`scholia_prod`).
 *
 * Security & isolation invariants:
 * - Creates a strictly separate institution: "Scholia Demo Academy (Synthetic)" (`code: "DEMO-ACADEMY"`).
 * - NEVER reads, modifies, deletes, or shares records with any other institution (e.g., owner's real institution).
 * - Refuses `studentDB`, `scholia_staging`, `admin`, `local`, `config`, and any unknown DB name.
 * - Requires `--confirm-demo-institution` for write or cleanup operations.
 * - Checks GLOBAL email uniqueness before creating any user (login resolves strictly by email).
 * - Preserves mandatory administrator TOTP MFA (enforced automatically by REQUIRE_ADMIN_MFA=true in production).
 * - Zero hardcoded passwords, zero credential-file reads, zero HTTP exposure, zero fake data in owner's real institution.
 * - Generated passwords for the 6 permanent demo login accounts print ONLY to local stdout.
 * - `--cleanup-demo-academy` is hard-locked to `code === "DEMO-ACADEMY"` and deletes strictly by `institutionId`.
 *
 * Usage (owner's private PowerShell, inside sms/backend/):
 *   $sec = Read-Host "Paste scholia_prod MONGODB_URI" -AsSecureString
 *   $env:MONGODB_URI = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
 *   npx tsx scripts/provision-demo-academy.ts --dry-run
 *   npx tsx scripts/provision-demo-academy.ts --confirm-demo-institution
 *   Remove-Item Env:MONGODB_URI
 *
 * Optional flags:
 *   --dry-run                  Preview planned counts and check collisions without writing.
 *   --cleanup-demo-academy     Remove ONLY the DEMO-ACADEMY institution and its scoped records.
 *   --rotate-non-admin         Regenerate passwords for the 5 non-admin demo accounts (preserves admin & MFA).
 *   --allow-loopback-test      Allow 127.0.0.1 / localhost DBs for local automated isolation testing.
 */

const DEMO_CODE = "DEMO-ACADEMY";
const DEMO_NAME = "Scholia Demo Academy (Synthetic)";
const MANIFEST_ACTION = "demo_academy.seed.manifest";
const MANIFEST_ID = "SCH-DEMO-ACADEMY-V1";

const FIRST_NAMES_F = [
  "Aarohi", "Aditi", "Ananya", "Anika", "Avni", "Bhavya", "Diya", "Divya", "Esha", "Gauri",
  "Ishita", "Jhanvi", "Kavya", "Khushi", "Kriti", "Meera", "Mitali", "Nandini", "Neha", "Nidhi",
  "Palak", "Pooja", "Prachi", "Priya", "Radhika", "Rhea", "Riya", "Sakshi", "Sanya", "Shruti",
  "Sneha", "Tanvi", "Trisha", "Vaishnavi", "Vidya"
];
const FIRST_NAMES_M = [
  "Aarav", "Aditya", "Akash", "Aman", "Ankit", "Arjun", "Aryan", "Chirag", "Darshan", "Dev",
  "Dhruv", "Gaurav", "Harsh", "Ishaan", "Jay", "Kabir", "Karan", "Kartik", "Manav", "Mihir",
  "Nikhil", "Om", "Parth", "Pranav", "Rahul", "Raj", "Rohan", "Sahil", "Samar", "Siddharth",
  "Soham", "Tanmay", "Varun", "Vedant", "Yash"
];
const LAST_NAMES = [
  "Patel", "Sharma", "Verma", "Deshmukh", "Kulkarni", "Joshi", "Mehta", "Nair", "Iyer", "Rao",
  "Singh", "Gupta", "Shah", "Desai", "Bhat", "Menon", "Reddy", "Agarwal", "Chauhan", "Mishra",
  "Trivedi", "Pandya", "Solanki", "Chaudhary", "Tiwari", "Banerjee", "Kapoor", "Malhotra", "Soni", "Thakur"
];

function deterministicName(index: number): string {
  const pool = index % 2 === 0 ? FIRST_NAMES_F : FIRST_NAMES_M;
  return `${pool[index % pool.length]} ${LAST_NAMES[(index * 7 + 3) % LAST_NAMES.length]}`;
}

function generateStrongPassword(): string {
  return `${randomBytes(16).toString("base64url")}!A9`;
}

function sha256(val: string): string {
  return createHash("sha256").update(val).digest("hex");
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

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

async function runCleanup(dryRun: boolean): Promise<void> {
  const demoInst = await InstitutionModel.findOne({ code: DEMO_CODE });
  if (!demoInst) {
    console.log(JSON.stringify({ status: "NO_DEMO_INSTITUTION_FOUND", code: DEMO_CODE }, null, 2));
    return;
  }
  if (demoInst.code !== DEMO_CODE) {
    throw new Error("Safety stop: refusing cleanup on non-DEMO-ACADEMY institution.");
  }

  const instId = demoInst._id;
  const models: Array<[string, mongoose.Model<any>]> = [
    ["submissions", SubmissionModel],
    ["assignments", AssignmentModel],
    ["assessments", AssessmentModel],
    ["attendanceSessions", AttendanceSessionModel],
    ["timetable", TimetableEntryModel],
    ["leaves", LeaveRequestModel],
    ["notices", NoticeModel],
    ["holidays", HolidayEventModel],
    ["invitations", InvitationModel],
    ["guardianLinks", GuardianLinkModel],
    ["enrollments", StudentEnrollmentModel],
    ["teachingAssignments", TeachingAssignmentModel],
    ["students", StudentProfileModel],
    ["faculty", FacultyProfileModel],
    ["subjects", SubjectModel],
    ["groups", AcademicGroupModel],
    ["programmes", ProgrammeModel],
    ["departments", DepartmentModel],
    ["academicYears", AcademicYearModel],
    ["sessions", SessionModel],
    ["mfaFactors", MfaFactorModel],
    ["auditLogs", AuditLogModel],
    ["users", UserModel]
  ];

  const counts: Record<string, number> = {};
  for (const [label, model] of models) {
    if (dryRun) {
      counts[label] = await model.countDocuments({ institutionId: instId });
    } else {
      const res = await model.deleteMany({ institutionId: instId });
      counts[label] = res.deletedCount ?? 0;
    }
  }

  if (!dryRun) {
    await InstitutionModel.deleteOne({ _id: instId, code: DEMO_CODE });
  }

  console.log(
    JSON.stringify(
      {
        status: dryRun ? "DEMO_CLEANUP_DRY_RUN" : "DEMO_CLEANUP_COMPLETE",
        institutionCode: DEMO_CODE,
        institutionRemoved: !dryRun,
        affected: counts,
        safetyNote: "Only records strictly matching DEMO-ACADEMY institutionId were targeted. All other institutions untouched."
      },
      null,
      2
    )
  );
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const cleanup = args.includes("--cleanup-demo-academy");
  const rotateNonAdmin = args.includes("--rotate-non-admin");
  const confirmed = args.includes("--confirm-demo-institution");
  const allowLoopback = args.includes("--allow-loopback-test");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("Missing MONGODB_URI environment variable.");
  const dbName = assertSafeTarget(uri, allowLoopback);
  if (!dryRun && !confirmed) {
    throw new Error("Safety stop: pass --confirm-demo-institution explicitly for write or cleanup operations.");
  }

  const demoAdminEmail = (process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase() || "admin@demo-academy.scholia.local");
  const roleDefs = [
    { key: "administrator", email: demoAdminEmail, fullName: "Demo Academy Administrator", roles: ["administrator"] as const },
    { key: "principal", email: "principal@demo-academy.scholia.local", fullName: "Dr. Meera Kulkarni (Demo)", roles: ["principal"] as const },
    { key: "hod", email: "hod@demo-academy.scholia.local", fullName: "Prof. Arvind Deshmukh (Demo)", roles: ["hod"] as const },
    { key: "teacher", email: "teacher@demo-academy.scholia.local", fullName: "Ananya Verma (Demo)", roles: ["teacher"] as const },
    { key: "student", email: "student@demo-academy.scholia.local", fullName: "Rohan Sharma (Demo)", roles: ["student"] as const },
    { key: "parent", email: "parent@demo-academy.scholia.local", fullName: "Kavita Sharma (Demo)", roles: ["parent"] as const }
  ];

  await mongoose.connect(uri);
  try {
    if (cleanup) {
      await runCleanup(dryRun);
      return;
    }

    const existingDemoInst = await InstitutionModel.findOne({ code: DEMO_CODE }).lean();
    // Global email collision guard: ensure NONE of the 6 demo emails belong to another institution
    const conflicts = await UserModel.find({
      email: { $in: roleDefs.map((r) => r.email) },
      ...(existingDemoInst ? { institutionId: { $ne: existingDemoInst._id } } : {})
    })
      .select("email institutionId")
      .lean();
    if (conflicts.length > 0) {
      throw new Error(
        `Global email collision detected (${conflicts.map((c) => c.email).join(", ")}). Aborting to prevent login ambiguity with an existing institution.`
      );
    }

    const existingManifest = existingDemoInst
      ? await AuditLogModel.findOne({
          institutionId: existingDemoInst._id,
          action: MANIFEST_ACTION,
          resourceId: MANIFEST_ID
        }).lean()
      : null;

    if (dryRun) {
      const otherInstCount = await InstitutionModel.countDocuments({ code: { $ne: DEMO_CODE } });
      console.log(
        JSON.stringify(
          {
            status: "DRY_RUN",
            database: dbName,
            institution: { name: DEMO_NAME, code: DEMO_CODE, type: "college" },
            alreadyExists: Boolean(existingDemoInst),
            alreadySeeded: Boolean(existingManifest),
            otherInstitutionsUntouched: otherInstCount,
            emailCollisions: 0,
            loginIdentities: roleDefs.map((r) => ({ role: r.key, email: r.email })),
            plannedCounts: existingManifest
              ? { note: "DEMO-ACADEMY is already populated. Re-run is a safe no-op unless --rotate-non-admin is passed." }
              : {
                  academicYears: 2, departments: 4, programmes: 4, semesters: 6, academicGroups: 12,
                  subjects: 24, hods: 4, facultyProfiles: 20, teachingAssignments: 24, students: 120,
                  enrollments: 240, guardianLinks: 101, timetableEntries: 150, attendanceSessions: 120,
                  attendanceRecords: 3600, assessments: 44, marksRecords: 1320, assignments: 30,
                  submissions: 182, leaveRequests: 25, notices: 20, calendarEvents: 15, invitations: 4, auditLogs: 12
                }
          },
          null,
          2
        )
      );
      return;
    }

    // Create or load the strictly isolated Scholia Demo Academy institution
    let institution = await InstitutionModel.findOne({ code: DEMO_CODE });
    if (!institution) {
      institution = await InstitutionModel.create({
        name: DEMO_NAME,
        code: DEMO_CODE,
        type: "college",
        timezone: "Asia/Kolkata",
        contactEmail: "demo-academy@example.edu",
        requireAdultGuardianConsent: true,
        status: "active"
      });
    }
    const instId = institution._id;

    // Create or preserve the 6 permanent demo login accounts (passwords printed ONLY to stdout)
    const accountsReport: Array<{
      role: string;
      email: string;
      status: "created" | "existing" | "rotated";
      temporaryPassword?: string;
      mfaRequiredOnFirstLogin?: boolean;
    }> = [];
    const roleUsers: Record<string, InstanceType<typeof UserModel>> = {};

    for (const def of roleDefs) {
      const existing = await UserModel.findOne({ institutionId: instId, email: def.email });
      if (existing) {
        if (rotateNonAdmin && def.key !== "administrator") {
          const nextPwd = generateStrongPassword();
          existing.passwordHash = await hashPassword(nextPwd);
          existing.status = "active";
          existing.passwordChangedAt = new Date();
          await existing.save();
          accountsReport.push({ role: def.key, email: def.email, status: "rotated", temporaryPassword: nextPwd });
        } else {
          accountsReport.push({ role: def.key, email: def.email, status: "existing" });
        }
        roleUsers[def.key] = existing;
        continue;
      }

      const pwd = generateStrongPassword();
      const created = await UserModel.create({
        institutionId: instId,
        email: def.email,
        fullName: def.fullName,
        passwordHash: await hashPassword(pwd),
        roles: [...def.roles],
        status: "active",
        mustChangePassword: false
      });
      roleUsers[def.key] = created;
      accountsReport.push({
        role: def.key,
        email: def.email,
        status: "created",
        temporaryPassword: pwd,
        ...(def.key === "administrator" ? { mfaRequiredOnFirstLogin: true } : {})
      });
    }

    if (existingManifest) {
      console.log(
        JSON.stringify(
          {
            status: "ALREADY_SEEDED_NOOP",
            database: dbName,
            institution: { name: institution.name, code: institution.code },
            accounts: accountsReport,
            note: "Existing academic records and admin MFA preserved untouched."
          },
          null,
          2
        )
      );
      return;
    }

    const admin = roleUsers.administrator;
    const principal = roleUsers.principal;
    const primaryHod = roleUsers.hod;
    const primaryTeacher = roleUsers.teacher;
    const primaryStudentUser = roleUsers.student;
    const primaryParent = roleUsers.parent;

    const backgroundHash = await hashPassword(randomBytes(24).toString("base64url"));
    const today = new Date().toISOString().slice(0, 10);

    // 1. Academic Years
    const prevYear = await AcademicYearModel.create({
      institutionId: instId, label: "2025-26", startsOn: "2025-06-01", endsOn: "2026-04-30", isCurrent: false, status: "active"
    });
    const currYear = await AcademicYearModel.create({
      institutionId: instId, label: "2026-27", startsOn: "2026-06-01", endsOn: "2027-04-30", isCurrent: true, status: "active"
    });
    institution.activeAcademicYearId = currYear._id;
    await institution.save();

    const makeBgUser = (email: string, fullName: string, role: "hod" | "teacher" | "student" | "parent", status: "active" | "inactive" = "active") =>
      UserModel.create({ institutionId: instId, email, fullName, passwordHash: backgroundHash, roles: [role], status, mustChangePassword: false });

    // 2. 4 Departments, 4 Programmes, 4 HODs
    const deptDefs = [
      { code: "CS", name: "Computer Science", progCode: "BSC-CS", progName: "B.Sc. Computer Science", hod: primaryHod },
      { code: "ECE", name: "Electronics & Comm.", progCode: "BSC-ECE", progName: "B.Sc. Electronics", hod: await makeBgUser("demo.hod.ece@example.edu", "Dr. Suresh Nair", "hod") },
      { code: "ME", name: "Mechanical Engg.", progCode: "BTECH-ME", progName: "B.Tech Mechanical", hod: await makeBgUser("demo.hod.me@example.edu", "Dr. Kavita Iyer", "hod") },
      { code: "BBA", name: "Business Admin.", progCode: "BBA-GEN", progName: "BBA Management", hod: await makeBgUser("demo.hod.bba@example.edu", "Dr. Rajesh Kulkarni", "hod") }
    ];
    const depts: Array<InstanceType<typeof DepartmentModel>> = [];
    const progs: Array<InstanceType<typeof ProgrammeModel>> = [];
    for (const d of deptDefs) {
      const dept = await DepartmentModel.create({ institutionId: instId, name: d.name, code: d.code, hodUserId: d.hod._id, status: "active" });
      const prog = await ProgrammeModel.create({ institutionId: instId, departmentId: dept._id, name: d.progName, code: d.progCode, durationTerms: 6, status: "active" });
      depts.push(dept);
      progs.push(prog);
    }

    // 3. 6 Semesters + 12 Academic Groups
    const sem1 = await AcademicGroupModel.create({ institutionId: instId, academicYearId: prevYear._id, kind: "semester", label: "Semester I", code: "SEM-1", status: "archived" });
    const sem2 = await AcademicGroupModel.create({ institutionId: instId, academicYearId: prevYear._id, kind: "semester", label: "Semester II", code: "SEM-2", status: "archived" });
    const sem3 = await AcademicGroupModel.create({ institutionId: instId, academicYearId: currYear._id, kind: "semester", label: "Semester III", code: "SEM-3", status: "active" });
    const sem4 = await AcademicGroupModel.create({ institutionId: instId, academicYearId: currYear._id, kind: "semester", label: "Semester IV", code: "SEM-4", status: "active" });
    const sem5 = await AcademicGroupModel.create({ institutionId: instId, academicYearId: currYear._id, kind: "semester", label: "Semester V", code: "SEM-5", status: "active" });
    await AcademicGroupModel.create({ institutionId: instId, academicYearId: currYear._id, kind: "semester", label: "Semester VI", code: "SEM-6", status: "active" });

    const activeCohorts = await AcademicGroupModel.insertMany([
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[0]._id, programmeId: progs[0]._id, parentGroupId: sem3._id, coordinatorUserId: primaryTeacher._id, kind: "batch", label: "CS Semester III · Batch A", code: "SEM3-A", status: "active" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[1]._id, programmeId: progs[1]._id, parentGroupId: sem3._id, coordinatorUserId: deptDefs[1].hod._id, kind: "batch", label: "ECE Semester III · Batch A", code: "ECE3-A", status: "active" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[2]._id, programmeId: progs[2]._id, parentGroupId: sem5._id, coordinatorUserId: deptDefs[2].hod._id, kind: "batch", label: "ME Semester V · Batch A", code: "ME5-A", status: "active" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[3]._id, programmeId: progs[3]._id, parentGroupId: sem4._id, coordinatorUserId: deptDefs[3].hod._id, kind: "batch", label: "BBA Semester IV · Batch A", code: "BBA4-A", status: "active" }
    ]);
    const prevCohorts = await AcademicGroupModel.insertMany([
      { institutionId: instId, academicYearId: prevYear._id, departmentId: depts[0]._id, programmeId: progs[0]._id, parentGroupId: sem1._id, kind: "batch", label: "CS Semester I (2025-26)", code: "CS1-OLD", status: "archived" },
      { institutionId: instId, academicYearId: prevYear._id, departmentId: depts[1]._id, programmeId: progs[1]._id, parentGroupId: sem1._id, kind: "batch", label: "ECE Semester I (2025-26)", code: "ECE1-OLD", status: "archived" },
      { institutionId: instId, academicYearId: prevYear._id, departmentId: depts[2]._id, programmeId: progs[2]._id, parentGroupId: sem1._id, kind: "batch", label: "ME Semester III (2025-26)", code: "ME3-OLD", status: "archived" },
      { institutionId: instId, academicYearId: prevYear._id, departmentId: depts[3]._id, programmeId: progs[3]._id, parentGroupId: sem2._id, kind: "batch", label: "BBA Semester II (2025-26)", code: "BBA2-OLD", status: "archived" }
    ]);
    await AcademicGroupModel.insertMany([
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[0]._id, programmeId: progs[0]._id, parentGroupId: sem3._id, kind: "batch", label: "CS Cloud Lab Group", code: "CS-ELECT", status: "active" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[1]._id, programmeId: progs[1]._id, parentGroupId: sem3._id, kind: "batch", label: "ECE VLSI Lab Group", code: "ECE-VLSI", status: "active" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[2]._id, programmeId: progs[2]._id, parentGroupId: sem5._id, kind: "batch", label: "ME Legacy CAD Batch", code: "ME-CAD-ARC", status: "archived" },
      { institutionId: instId, academicYearId: currYear._id, departmentId: depts[3]._id, programmeId: progs[3]._id, parentGroupId: sem4._id, kind: "batch", label: "BBA Legacy Finance Batch", code: "BBA-FIN-ARC", status: "archived" }
    ]);

    // 4. 24 Subjects
    const subjDefs: Array<Array<[string, string, number]>> = [
      [["CS-301", "Data Structures", 4], ["CS-302", "Operating Systems", 4], ["CS-303", "Database Systems", 4], ["CS-304", "Computer Networks", 3], ["CS-305", "Discrete Mathematics", 3], ["CS-306", "DS Lab Practical", 2]],
      [["EC-301", "Digital Electronics", 4], ["EC-302", "Signals & Systems", 4], ["EC-303", "Analog Circuits", 3], ["EC-304", "Microprocessors", 4], ["EC-305", "EM Fields", 3], ["EC-306", "Electronics Lab", 2]],
      [["ME-501", "Thermodynamics", 4], ["ME-502", "Fluid Mechanics", 4], ["ME-503", "Machine Design", 4], ["ME-504", "Manufacturing Tech", 3], ["ME-505", "Heat Transfer", 3], ["ME-506", "CAD/CAM Lab", 2]],
      [["BB-401", "Financial Accounting", 4], ["BB-402", "Marketing Management", 3], ["BB-403", "Business Law", 3], ["BB-404", "HR Strategy", 3], ["BB-405", "Operations Research", 4], ["BB-406", "Business Analytics Lab", 2]]
    ];
    const subjectsByDept: Array<Array<InstanceType<typeof SubjectModel>>> = [];
    for (let d = 0; d < 4; d++) {
      subjectsByDept.push(
        await SubjectModel.insertMany(
          subjDefs[d].map(([code, name, credits]) => ({
            institutionId: instId, departmentId: depts[d]._id, programmeId: progs[d]._id, groupId: activeCohorts[d]._id, name, code, credits, status: "active"
          }))
        )
      );
    }

    // 5. 20 Faculty + 24 Teaching Assignments
    const facDesigs = ["Assistant Professor", "Associate Professor", "Senior Lecturer", "Professor", "Lab Instructor"];
    const bgFacUsers = await UserModel.insertMany(
      Array.from({ length: 19 }, (_, idx) => ({
        institutionId: instId,
        email: `demo.faculty.${idx + 2}@example.edu`,
        fullName: deterministicName(idx + 11),
        passwordHash: backgroundHash,
        roles: ["teacher"],
        status: idx >= 17 ? "inactive" : "active",
        mustChangePassword: false
      }))
    );
    const facultyList = await FacultyProfileModel.insertMany(
      Array.from({ length: 20 }, (_, i) => {
        const u = i === 0 ? primaryTeacher : bgFacUsers[i - 1];
        return {
          institutionId: instId,
          userId: u._id,
          fullName: u.fullName,
          employeeCode: i === 0 ? "FAC-DEMO-001" : `FAC-${201 + i}`,
          designation: facDesigs[i % facDesigs.length],
          departmentId: depts[Math.floor(i / 5)]._id,
          email: u.email,
          status: i >= 18 ? "archived" : "active"
        };
      })
    );
    const taDocs = [];
    for (let d = 0; d < 4; d++) {
      for (let s = 0; s < 6; s++) {
        const fac = facultyList[d * 5 + (s % 4)];
        taDocs.push({
          institutionId: instId, facultyId: fac._id, teacherUserId: fac.userId,
          subjectId: subjectsByDept[d][s]._id, groupId: activeCohorts[d]._id, academicYearId: currYear._id, status: "active"
        });
      }
    }
    await TeachingAssignmentModel.insertMany(taDocs);

    // 6. 120 Students + 240 Enrollments
    const bgStuUsers = await UserModel.insertMany(
      Array.from({ length: 119 }, (_, idx) => {
        const i = idx + 1;
        const d = Math.floor(i / 30);
        const l = i % 30;
        const isArchived = l === 29 && d >= 2;
        return {
          institutionId: instId,
          email: `demo.student.${deptDefs[d].code.toLowerCase()}.${String(l + 1).padStart(2, "0")}@example.edu`,
          fullName: deterministicName(i + 40),
          passwordHash: backgroundHash,
          roles: ["student"],
          status: isArchived ? "inactive" : "active",
          mustChangePassword: false
        };
      })
    );
    const allStudents = await StudentProfileModel.insertMany(
      Array.from({ length: 120 }, (_, i) => {
        const d = Math.floor(i / 30);
        const l = i % 30;
        const isPrimary = i === 0;
        const u = isPrimary ? primaryStudentUser : bgStuUsers[i - 1];
        const isArchived = !isPrimary && l === 29 && d >= 2;
        const isAdult = !isPrimary && l >= 24;
        return {
          institutionId: instId,
          userId: u._id,
          fullName: u.fullName,
          rollNo: isPrimary ? "DEMO-001" : `${deptDefs[d].code}-26-${String(l + 1).padStart(2, "0")}`,
          classLabel: activeCohorts[d].label,
          departmentId: depts[d]._id,
          programmeId: progs[d]._id,
          currentGroupId: activeCohorts[d]._id,
          email: u.email,
          dob: isAdult ? "2005-04-12" : "2009-08-19",
          isAdult,
          status: isArchived ? "archived" : "active"
        };
      })
    );
    const studentsByDept = [0, 1, 2, 3].map((d) => allStudents.slice(d * 30, d * 30 + 30));

    const enrDocs = [];
    for (let i = 0; i < 120; i++) {
      const d = Math.floor(i / 30);
      const l = i % 30;
      const stu = allStudents[i];
      enrDocs.push(
        { institutionId: instId, studentId: stu._id, academicYearId: prevYear._id, groupId: prevCohorts[d]._id, rollNoInYear: `${deptDefs[d].code}-25-${String(l + 1).padStart(2, "0")}`, status: "promoted" },
        { institutionId: instId, studentId: stu._id, academicYearId: currYear._id, groupId: activeCohorts[d]._id, rollNoInYear: stu.rollNo, status: stu.status === "archived" ? "archived" : "active" }
      );
    }
    await StudentEnrollmentModel.insertMany(enrDocs);

    // 7. 100 Guardians + 101 Links (incl. sibling + adult consent mix + 1 revoked)
    const bgGuardUsers = await UserModel.insertMany(
      Array.from({ length: 99 }, (_, idx) => ({
        institutionId: instId,
        email: `demo.guardian.${String(idx + 2).padStart(3, "0")}@example.edu`,
        fullName: deterministicName(idx + 151),
        passwordHash: backgroundHash,
        roles: ["parent"],
        status: "active",
        mustChangePassword: false
      }))
    );
    const glDocs: Array<Record<string, unknown>> = [];
    for (let g = 0; g < 100; g++) {
      const u = g === 0 ? primaryParent : bgGuardUsers[g - 1];
      const stu = allStudents[g];
      glDocs.push({
        institutionId: instId, guardianUserId: u._id, studentId: stu._id,
        relationship: g % 2 === 0 ? "mother" : "father",
        consentStatus: stu.isAdult ? (g % 3 === 0 ? "granted" : g % 3 === 1 ? "pending" : "revoked") : "not_required",
        status: g === 99 ? "revoked" : "active",
        verifiedByUserId: admin._id,
        ...(g === 99 ? { revokedAt: new Date() } : {})
      });
      if (g === 1) {
        glDocs.push({
          institutionId: instId, guardianUserId: u._id, studentId: allStudents[100]._id,
          relationship: "father", consentStatus: allStudents[100].isAdult ? "granted" : "not_required",
          status: "active", verifiedByUserId: admin._id
        });
      }
    }
    await GuardianLinkModel.insertMany(glDocs);

    // 8. 150 Conflict-Free Timetable Entries
    const slots: Array<[number, number, "class" | "lab" | "break"]> = [
      [540, 600, "class"], [600, 660, "class"], [660, 675, "break"], [675, 735, "class"],
      [735, 795, "class"], [840, 900, "class"], [900, 960, "lab"]
    ];
    const ttDocs = [];
    let ttIdx = 0;
    for (let d = 0; d < 4; d++) {
      for (let day = 1; day <= 6 && ttIdx < 150; day++) {
        for (let sl = 0; sl < slots.length && ttIdx < 150; sl++) {
          if (day === 6 && sl > 3) continue;
          const [startMinutes, endMinutes, slotType] = slots[sl];
          const sIdx = slotType === "lab" ? 5 : (day + sl) % 5;
          const fac = facultyList[d * 5 + (sIdx % 4)];
          ttDocs.push({
            institutionId: instId, academicYearId: currYear._id, groupId: activeCohorts[d]._id,
            subjectId: subjectsByDept[d][sIdx]._id, facultyId: fac._id, teacherUserId: fac.userId,
            dayOfWeek: day, startMinutes, endMinutes,
            room: slotType === "break" ? `BREAK-${deptDefs[d].code}` : `${deptDefs[d].code}-${101 + sl + day}`,
            slotType, effectiveFrom: "2026-06-01", effectiveTo: "2027-04-30",
            status: ttIdx % 37 === 0 ? "cancelled" : "active"
          });
          ttIdx++;
        }
      }
    }
    await TimetableEntryModel.insertMany(ttDocs);

    // 9. 120 Attendance Sessions x 30 students = 3,600 records
    const attDocs = [];
    for (let d = 0; d < 4; d++) {
      for (let off = 0; off < 30; off++) {
        const fac = facultyList[d * 5 + (off % 4)];
        attDocs.push({
          institutionId: instId, academicYearId: currYear._id, groupId: activeCohorts[d]._id,
          subjectId: subjectsByDept[d][off % 5]._id, recordedByUserId: fac.userId ?? primaryTeacher._id,
          date: addDaysIso(today, -(off + 1)), periodLabel: `Period ${(off % 4) + 1}`,
          status: off === 0 ? "draft" : off === 29 ? "cancelled" : off < 10 ? "submitted" : "locked",
          entries: studentsByDept[d].map((stu, sIdx) => {
            const h = (off * 13 + sIdx * 7 + d * 3) % 20;
            const st = sIdx >= 25 ? (h < 11 ? "present" : h < 18 ? "absent" : "late") : sIdx < 8 ? (h === 0 ? "late" : "present") : h < 15 ? "present" : h < 17 ? "late" : h === 17 ? "excused" : "absent";
            return { studentId: stu._id, status: st, ...(st === "excused" ? { remark: "Approved excuse" } : {}) };
          }),
          ...(off === 5 ? { correctionNote: "Corrected roll call per HOD review", reviewedByUserId: deptDefs[d].hod._id } : {})
        });
      }
    }
    await AttendanceSessionModel.insertMany(attDocs);

    // 10. 44 Assessments x 30 students = 1,320 marks records
    const aStatuses: Array<"published" | "approved" | "submitted" | "returned" | "draft"> = [
      "published", "published", "published", "published", "published", "published",
      "approved", "approved", "submitted", "returned", "draft"
    ];
    const aTypes: Array<"internal" | "term" | "practical" | "semester"> = ["internal", "term", "practical", "semester"];
    const assessDocs = [];
    for (let d = 0; d < 4; d++) {
      for (let a = 0; a < 11; a++) {
        const subj = subjectsByDept[d][a % 6];
        const status = aStatuses[a];
        const assessmentType = aTypes[a % 4];
        const maxMarks = assessmentType === "internal" ? 30 : assessmentType === "practical" ? 50 : 100;
        assessDocs.push({
          institutionId: instId, academicYearId: currYear._id, groupId: activeCohorts[d]._id, subjectId: subj._id,
          createdByUserId: facultyList[d * 5 + (a % 4)].userId ?? primaryTeacher._id,
          title: `${subj.name} — ${assessmentType.charAt(0).toUpperCase() + assessmentType.slice(1)} ${a + 1}`,
          assessmentType, date: addDaysIso(today, -(65 - a * 5)), maxMarks, passingMarks: Math.round(maxMarks * 0.4), status,
          marks: studentsByDept[d].map((stu, sIdx) => {
            if ((a + sIdx) % 29 === 0) return { studentId: stu._id, attendanceState: "absent", remark: "Medical leave" };
            if (status === "draft" && sIdx >= 27) return { studentId: stu._id, attendanceState: "not_assessed" };
            const pct = sIdx < 8 ? 0.82 + ((sIdx + a) % 15) * 0.01 : sIdx < 24 ? 0.56 + ((sIdx * 3 + a) % 22) * 0.01 : 0.24 + ((sIdx + a) % 18) * 0.01;
            return { studentId: stu._id, marksObtained: Math.min(maxMarks, Math.round(maxMarks * pct)), attendanceState: "present" };
          }),
          correctionHistory: a === 0 ? [{ correctedByUserId: deptDefs[d].hod._id, reason: "Verified re-totaling", previousRowCount: 30, newRowCount: 30, correctedAt: new Date() }] : [],
          ...(status === "returned" ? { reviewComment: "Verify absent flags before resubmitting.", reviewedByUserId: deptDefs[d].hod._id } : {}),
          ...(status === "approved" || status === "published" ? { reviewedByUserId: deptDefs[d].hod._id } : {}),
          ...(status === "published" ? { publishedAt: new Date() } : {})
        });
      }
    }
    await AssessmentModel.insertMany(assessDocs);

    // 11. 30 Assignments + 182 Submissions
    const insertedAssign = await AssignmentModel.insertMany(
      Array.from({ length: 30 }, (_, i) => {
        const d = i % 4;
        const subj = subjectsByDept[d][i % 6];
        return {
          institutionId: instId, groupId: activeCohorts[d]._id, subjectId: subj._id,
          createdByUserId: facultyList[d * 5 + (i % 4)].userId ?? primaryTeacher._id,
          title: `${subj.code} Assignment ${Math.floor(i / 4) + 1}: Applied Lab Report`,
          instructions: `Submit a concise written summary and optional link covering unit ${1 + (i % 4)} of ${subj.name}.`,
          dueDate: i < 12 ? addDaysIso(today, 3 + (i % 14)) : addDaysIso(today, -(2 + (i % 20))),
          maxMarks: 20, status: i < 4 ? "draft" : i < 22 ? "published" : "closed"
        };
      })
    );
    const subDocs = [];
    for (let i = 0; i < insertedAssign.length; i++) {
      if (insertedAssign[i].status === "draft") continue;
      const d = i % 4;
      for (let k = 0; k < 7; k++) {
        const stu = studentsByDept[d][k];
        const status = k < 3 ? "reviewed" : k < 5 ? "submitted" : "resubmission_requested";
        subDocs.push({
          institutionId: instId, assignmentId: insertedAssign[i]._id, studentId: stu._id,
          submittedByUserId: stu.userId ?? primaryStudentUser._id,
          content: `Completed synthetic submission for "${insertedAssign[i].title}".`,
          externalUrl: `https://example.edu/demo-academy/${i + 1}-${k + 1}`,
          status,
          ...(status === "reviewed" ? { marksAwarded: 14 + ((i + k) % 7), feedback: "Well structured.", reviewedByUserId: facultyList[d * 5].userId } : {}),
          ...(status === "resubmission_requested" ? { feedback: "Expand methodology notes.", reviewedByUserId: facultyList[d * 5].userId } : {})
        });
      }
    }
    await SubmissionModel.insertMany(subDocs);

    // 12. 25 Leaves
    await LeaveRequestModel.insertMany(
      Array.from({ length: 25 }, (_, i) => {
        const stu = allStudents[i < 2 ? 0 : i * 4];
        const status = i < 9 ? "pending" : i < 18 ? "approved" : i < 22 ? "rejected" : "cancelled";
        const startDate = addDaysIso(today, i < 9 ? 2 + i : -(5 + i));
        return {
          institutionId: instId, studentId: stu._id, requestedByUserId: stu.userId ?? primaryStudentUser._id,
          startDate, endDate: addDaysIso(startDate, 1 + (i % 3)),
          reason: i % 3 === 0 ? "Medical follow-up." : i % 3 === 1 ? "Inter-college symposium." : "Family event.",
          status,
          ...(status !== "pending" && status !== "cancelled" ? { reviewerUserId: deptDefs[Math.floor((i * 4) / 30) % 4].hod._id, reviewerComment: status === "approved" ? "Approved." : "Overlaps practical exam." } : {})
        };
      })
    );

    // 13. 20 Notices (includes clearly labeled pinned Synthetic Demo Notice!)
    await NoticeModel.insertMany(
      Array.from({ length: 20 }, (_, i) => {
        if (i === 0) {
          return {
            institutionId: instId, authorUserId: admin._id,
            title: "Notice: Synthetic Demonstration Institution",
            body: "Scholia Demo Academy contains fictional synthetic records only for isolated live walkthroughs. It is completely separated from real institutional accounts and legacy data.",
            audienceType: "institution", priority: "important", pinned: true,
            expiresAt: addDaysIso(today, 365), status: "published", readByUserIds: []
          };
        }
        const audienceType = i < 7 ? "institution" : i < 12 ? "department" : i < 16 ? "group" : "role";
        const status = i === 18 ? "draft" : i === 19 ? "archived" : "published";
        return {
          institutionId: instId, authorUserId: i < 10 ? principal._id : deptDefs[i % 4].hod._id,
          title: `Academic Circular #${i + 1}: ${audienceType === "institution" ? "Schedule Update" : audienceType === "department" ? `${deptDefs[i % 4].code} Briefing` : audienceType === "group" ? "Batch Lab Reminder" : "Portal Notice"}`,
          body: "Synthetic demonstration notice — review schedules, attendance guidelines, and deadlines inside your workspace.",
          audienceType,
          ...(audienceType === "department" ? { audienceId: depts[i % 4]._id } : {}),
          ...(audienceType === "group" ? { audienceId: activeCohorts[i % 4]._id } : {}),
          ...(audienceType === "role" ? { audienceRole: i % 2 === 0 ? "teacher" : "parent" } : {}),
          priority: i % 4 === 0 ? "important" : "normal", pinned: i === 1,
          expiresAt: i === 17 ? addDaysIso(today, -3) : addDaysIso(today, 45),
          status, ...(status === "archived" ? { archivedAt: new Date() } : {}),
          readByUserIds: i < 5 ? [admin._id, principal._id] : []
        };
      })
    );

    // 14. 15 Calendar Events
    await HolidayEventModel.insertMany([
      ["Republic Day Holiday", -20, "holiday"], ["Orientation Assembly", -15, "event"], ["Mid-Term Internal Window", -5, "exam_window"],
      ["Annual Science Symposium", 4, "event"], ["Holi Festival Break", 9, "holiday"], ["Faculty Workshop", 12, "event"],
      ["Practical Lab Assessment Week", 18, "exam_window"], ["Guest Lecture: Systems Design", 22, "event"], ["Parent-Teacher Conference", 28, "event"],
      ["Founders Day Celebration", 35, "event"], ["Spring Study Break", 42, "holiday"], ["Final Theory Exams Start", 48, "exam_window"],
      ["Final Theory Exams End", 58, "exam_window"], ["Result Moderation Committee", 64, "event"], ["Academic Year Closing", 75, "event"]
    ].map(([title, offset, kind]) => ({ institutionId: instId, title, date: addDaysIso(today, offset as number), kind, description: "Synthetic demonstration calendar item." })));

    // 15. 4 Invitations + 12 Audit Logs + Manifest
    await InvitationModel.insertMany([
      { email: "demo.invite.1@example.edu", fullName: "Nisha Verma", roles: ["teacher"], expiresAt: new Date(Date.now() + 7 * 86400_000) },
      { email: "demo.invite.2@example.edu", fullName: "Vikram Rao", roles: ["parent"], expiresAt: new Date(Date.now() + 7 * 86400_000) },
      { email: "demo.invite.3@example.edu", fullName: "Priya Menon", roles: ["student"], expiresAt: new Date(Date.now() + 7 * 86400_000), acceptedAt: new Date() },
      { email: "demo.invite.4@example.edu", fullName: "Karan Joshi", roles: ["teacher"], expiresAt: new Date(Date.now() + 7 * 86400_000), revokedAt: new Date() }
    ].map((x) => ({ institutionId: instId, createdByUserId: admin._id, tokenHash: sha256(randomBytes(32).toString("hex")), ...x })));

    await AuditLogModel.insertMany(
      Array.from({ length: 12 }, (_, idx) => ({
        institutionId: instId,
        actorUserId: idx % 3 === 0 ? admin._id : idx % 3 === 1 ? principal._id : primaryHod._id,
        actorRoles: idx % 3 === 0 ? ["administrator"] : idx % 3 === 1 ? ["principal"] : ["hod"],
        action: ["attendance.session.locked", "assessment.published", "leave.approved", "notice.published", "guardian.link.verified", "invitation.issued"][idx % 6],
        resourceType: ["AttendanceSession", "Assessment", "LeaveRequest", "Notice", "GuardianLink", "Invitation"][idx % 6],
        outcome: idx === 11 ? "denied" : "success",
        metadata: { syntheticBatch: MANIFEST_ID, sampleIndex: idx + 1 }
      }))
    );

    await AuditLogModel.create({
      institutionId: instId, actorUserId: admin._id, actorRoles: ["administrator"],
      action: MANIFEST_ACTION, resourceType: "SeedManifest", resourceId: MANIFEST_ID, outcome: "success",
      metadata: { demoInstitutionCode: DEMO_CODE }
    });

    console.log(
      JSON.stringify(
        {
          status: "DEMO_ACADEMY_READY",
          database: dbName,
          institution: { name: institution.name, code: institution.code, type: institution.type },
          summary: {
            academicYears: 2, departments: 4, programmes: 4, semesters: 6, academicGroups: 12,
            subjects: 24, hods: 4, facultyProfiles: 20, teachingAssignments: 24, students: 120,
            enrollments: 240, guardianLinks: glDocs.length, timetableEntries: ttDocs.length,
            attendanceSessions: attDocs.length, attendanceRecords: attDocs.length * 30,
            assessments: assessDocs.length, marksRecords: assessDocs.length * 30,
            assignments: insertedAssign.length, submissions: subDocs.length,
            leaveRequests: 25, notices: 20, calendarEvents: 15, invitations: 4, auditLogs: 12
          },
          accounts: accountsReport,
          loginUrl: "https://scholia-os.vercel.app/login",
          securityNote: "Save temporaryPassword values in your private password manager and clear terminal history. Demo administrator must enroll TOTP MFA on first login.",
          cleanupCommand: "npx tsx scripts/provision-demo-academy.ts --cleanup-demo-academy --confirm-demo-institution"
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
  console.error("Demo academy provisioning failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
