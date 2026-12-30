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
  NoticeModel,
  SubmissionModel,
  TimetableEntryModel
} from "../src/modules/operations/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Owner-operated comprehensive synthetic academic dataset seeder for `scholia_staging`.
 *
 * Safety invariants:
 * - Strictly targets `scholia_staging` ONLY (explicitly rejects `scholia_prod`, `studentDB`, etc.).
 * - Loopback test DBs require explicit `--allow-loopback-test`.
 * - Preserves existing administrator, enrolled MFA factor, and all 6 permanent staging accounts untouched.
 * - Zero hardcoded secrets, zero credential-file access, zero HTTP exposure.
 * - Idempotent across repeated runs; tracks created ObjectIds in a manifest record for surgical cleanup.
 * - Supports `--dry-run` (read-only preview) and `--cleanup-synthetic` (removes only tracked synthetic docs).
 *
 * Usage (owner's private PowerShell, inside sms/backend/):
 *   $sec = Read-Host "Paste scholia_staging MONGODB_URI" -AsSecureString
 *   $env:MONGODB_URI = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
 *   npx tsx scripts/seed-staging-dataset.ts --confirm-staging
 *   Remove-Item Env:MONGODB_URI
 *
 * Flags:
 *   --dry-run             Preview planned counts without writing any document.
 *   --cleanup-synthetic   Remove ONLY records recorded in the SCH-SYN-V1 manifest.
 *   --confirm-staging     Required acknowledgment for write/cleanup operations on scholia_staging.
 *   --allow-loopback-test Allow 127.0.0.1 / localhost DBs during local automated QA.
 */

const MANIFEST_ID = "SCH-SYN-V1";
const MANIFEST_ACTION = "staging.seed.manifest";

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

function deterministicName(index: number, forceGender?: "f" | "m"): string {
  const isFemale = forceGender ? forceGender === "f" : index % 2 === 0;
  const firstPool = isFemale ? FIRST_NAMES_F : FIRST_NAMES_M;
  const first = firstPool[index % firstPool.length];
  const last = LAST_NAMES[(index * 7 + 3) % LAST_NAMES.length];
  return `${first} ${last}`;
}

function extractDbName(uri: string): string {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, "").split("?")[0] || "";
  } catch {
    return "";
  }
}

function addDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function sha256(val: string): string {
  return createHash("sha256").update(val).digest("hex");
}

function assertSafeTarget(uri: string, allowLoopback: boolean): string {
  const dbName = extractDbName(uri);
  const forbidden = new Set(["scholia_prod", "studentDB", "admin", "local", "config", ""]);
  if (forbidden.has(dbName)) {
    throw new Error(`Safety stop: refusing forbidden or missing database "${dbName || "(empty)"}".`);
  }
  const isLoopback = uri.startsWith("mongodb://127.0.0.1:") || uri.startsWith("mongodb://localhost:");
  if (dbName === "scholia_staging") return dbName;
  if (isLoopback && allowLoopback) return dbName;
  throw new Error(
    `Safety stop: refusing database "${dbName}". Only "scholia_staging" is allowed (or loopback with --allow-loopback-test).`
  );
}

interface ManifestIds {
  users: string[];
  academicYears: string[];
  departments: string[];
  programmes: string[];
  groups: string[];
  subjects: string[];
  faculty: string[];
  teachingAssignments: string[];
  students: string[];
  enrollments: string[];
  guardianLinks: string[];
  timetable: string[];
  attendanceSessions: string[];
  assessments: string[];
  assignments: string[];
  submissions: string[];
  leaves: string[];
  notices: string[];
  holidays: string[];
  invitations: string[];
  auditLogs: string[];
}

function emptyManifest(): ManifestIds {
  return {
    users: [],
    academicYears: [],
    departments: [],
    programmes: [],
    groups: [],
    subjects: [],
    faculty: [],
    teachingAssignments: [],
    students: [],
    enrollments: [],
    guardianLinks: [],
    timetable: [],
    attendanceSessions: [],
    assessments: [],
    assignments: [],
    submissions: [],
    leaves: [],
    notices: [],
    holidays: [],
    invitations: [],
    auditLogs: []
  };
}

function toObjectIds(ids: string[]): Types.ObjectId[] {
  return ids.filter((id) => /^[a-f\d]{24}$/i.test(id)).map((id) => new mongoose.Types.ObjectId(id));
}

async function runCleanup(institutionId: Types.ObjectId, dryRun: boolean): Promise<void> {
  const manifest = await AuditLogModel.findOne({
    institutionId,
    action: MANIFEST_ACTION,
    resourceId: MANIFEST_ID
  }).sort({ createdAt: -1 });

  if (!manifest || !manifest.metadata || typeof manifest.metadata !== "object") {
    console.log(JSON.stringify({ status: "NO_MANIFEST_FOUND", deleted: {} }, null, 2));
    return;
  }

  const ids = (manifest.metadata as { ids?: ManifestIds }).ids ?? emptyManifest();
  const plan: Record<string, number> = {};
  const tasks: Array<[string, mongoose.Model<any>, string[]]> = [
    ["submissions", SubmissionModel, ids.submissions],
    ["assignments", AssignmentModel, ids.assignments],
    ["assessments", AssessmentModel, ids.assessments],
    ["attendanceSessions", AttendanceSessionModel, ids.attendanceSessions],
    ["timetable", TimetableEntryModel, ids.timetable],
    ["leaves", LeaveRequestModel, ids.leaves],
    ["notices", NoticeModel, ids.notices],
    ["holidays", HolidayEventModel, ids.holidays],
    ["invitations", InvitationModel, ids.invitations],
    ["auditLogs", AuditLogModel, ids.auditLogs],
    ["guardianLinks", GuardianLinkModel, ids.guardianLinks],
    ["enrollments", StudentEnrollmentModel, ids.enrollments],
    ["teachingAssignments", TeachingAssignmentModel, ids.teachingAssignments],
    ["students", StudentProfileModel, ids.students],
    ["faculty", FacultyProfileModel, ids.faculty],
    ["subjects", SubjectModel, ids.subjects],
    ["groups", AcademicGroupModel, ids.groups],
    ["programmes", ProgrammeModel, ids.programmes],
    ["departments", DepartmentModel, ids.departments],
    ["academicYears", AcademicYearModel, ids.academicYears],
    ["users", UserModel, ids.users]
  ];

  for (const [label, model, list] of tasks) {
    const oids = toObjectIds(list);
    if (oids.length === 0) {
      plan[label] = 0;
      continue;
    }
    if (dryRun) {
      plan[label] = await model.countDocuments({ _id: { $in: oids }, institutionId });
    } else {
      const res = await model.deleteMany({ _id: { $in: oids }, institutionId });
      plan[label] = res.deletedCount ?? 0;
    }
  }

  if (!dryRun) {
    await AuditLogModel.deleteOne({ _id: manifest._id });
  }

  console.log(
    JSON.stringify(
      {
        status: dryRun ? "CLEANUP_DRY_RUN" : "CLEANUP_COMPLETE",
        manifestId: MANIFEST_ID,
        preservedAccounts: ["administrator (+ MFA)", "principal", "hod", "teacher", "student", "parent"],
        affected: plan
      },
      null,
      2
    )
  );
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const cleanup = args.includes("--cleanup-synthetic");
  const confirmed = args.includes("--confirm-staging");
  const allowLoopback = args.includes("--allow-loopback-test");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("Missing MONGODB_URI environment variable.");
  }

  const dbName = assertSafeTarget(uri, allowLoopback);
  if (!dryRun && !confirmed) {
    throw new Error("Safety stop: pass --confirm-staging explicitly for write or cleanup operations.");
  }

  await mongoose.connect(uri);
  try {
    const institution = await InstitutionModel.findOne({ status: "active" }).sort({ createdAt: 1 });
    if (!institution) {
      throw new Error("No active institution found. Run bootstrap-admin.ts first.");
    }

    const admin = await UserModel.findOne({
      institutionId: institution._id,
      roles: "administrator",
      status: "active"
    }).sort({ createdAt: 1 });
    const principal = await UserModel.findOne({
      institutionId: institution._id,
      email: "principal@staging.scholia.local"
    });
    const primaryHod = await UserModel.findOne({
      institutionId: institution._id,
      email: "hod@staging.scholia.local"
    });
    const primaryTeacher = await UserModel.findOne({
      institutionId: institution._id,
      email: "teacher@staging.scholia.local"
    });
    const primaryStudentUser = await UserModel.findOne({
      institutionId: institution._id,
      email: "student@staging.scholia.local"
    });
    const primaryParent = await UserModel.findOne({
      institutionId: institution._id,
      email: "parent@staging.scholia.local"
    });

    if (!admin || !principal || !primaryHod || !primaryTeacher || !primaryStudentUser || !primaryParent) {
      throw new Error(
        "Missing one or more permanent staging accounts. Run scripts/provision-staging-accounts.ts --confirm-staging first."
      );
    }

    if (cleanup) {
      await runCleanup(institution._id, dryRun);
      return;
    }

    // Check existing manifest for idempotency
    const existingManifest = await AuditLogModel.findOne({
      institutionId: institution._id,
      action: MANIFEST_ACTION,
      resourceId: MANIFEST_ID
    }).lean();

    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            status: "DRY_RUN",
            database: dbName,
            institution: { name: institution.name, code: institution.code, type: institution.type },
            alreadySeeded: Boolean(existingManifest),
            plannedCounts: existingManifest
              ? { note: "Manifest SCH-SYN-V1 already exists. Re-run is a safe idempotent no-op." }
              : {
                  academicYears: 2,
                  departments: 4,
                  programmes: 4,
                  semesters: 6,
                  academicGroups: 12,
                  subjects: 24,
                  hods: 4,
                  facultyProfiles: 20,
                  students: 120,
                  enrollments: 240,
                  guardians: 100,
                  timetableEntries: 150,
                  attendanceSessions: 120,
                  attendanceRecords: 3600,
                  assessments: 44,
                  marksRecords: 1320,
                  assignments: 30,
                  submissions: 180,
                  leaveRequests: 25,
                  notices: 20,
                  calendarEvents: 15,
                  invitations: 4,
                  auditLogs: 12
                },
            preservedAccounts: [
              admin.email,
              principal.email,
              primaryHod.email,
              primaryTeacher.email,
              primaryStudentUser.email,
              primaryParent.email
            ]
          },
          null,
          2
        )
      );
      return;
    }

    if (existingManifest) {
      console.log(
        JSON.stringify(
          {
            status: "ALREADY_SEEDED_NOOP",
            database: dbName,
            manifestId: MANIFEST_ID,
            message:
              "Synthetic dataset SCH-SYN-V1 is already present. Zero duplicate records created. Use --cleanup-synthetic first if you want a fresh reseed."
          },
          null,
          2
        )
      );
      return;
    }

    const instId = institution._id;
    const manifest = emptyManifest();
    // Single CSPRNG scrypt hash reused ONLY for non-interactive background @example.edu records
    // (permanent 6 staging accounts keep their own existing passwords untouched!)
    const backgroundPasswordHash = await hashPassword(randomBytes(24).toString("base64url"));
    const today = new Date().toISOString().slice(0, 10);

    // 1. Academic Years (2: previous + current)
    const ensureYear = async (label: string, startsOn: string, endsOn: string, isCurrent: boolean) => {
      const existing = await AcademicYearModel.findOne({ institutionId: instId, label });
      if (existing) {
        if (existing.isCurrent !== isCurrent) {
          existing.isCurrent = isCurrent;
          await existing.save();
        }
        return existing;
      }
      const created = await AcademicYearModel.create({
        institutionId: instId,
        label,
        startsOn,
        endsOn,
        isCurrent,
        status: "active"
      });
      manifest.academicYears.push(String(created._id));
      return created;
    };

    const prevYear = await ensureYear("2025-26", "2025-06-01", "2026-04-30", false);
    const currYear = await ensureYear("2026-27", "2026-06-01", "2027-04-30", true);
    if (!institution.activeAcademicYearId || String(institution.activeAcademicYearId) !== String(currYear._id)) {
      institution.activeAcademicYearId = currYear._id;
      await institution.save();
    }

    // 2. Helper for creating synthetic background users safely
    const ensureSynUser = async (
      email: string,
      fullName: string,
      roles: Array<"hod" | "teacher" | "student" | "parent">,
      status: "active" | "inactive" = "active"
    ) => {
      const existing = await UserModel.findOne({ institutionId: instId, email });
      if (existing) return existing;
      const created = await UserModel.create({
        institutionId: instId,
        email,
        fullName,
        passwordHash: backgroundPasswordHash,
        roles,
        status,
        mustChangePassword: false
      });
      manifest.users.push(String(created._id));
      return created;
    };

    // 3. 4 HODs + 4 Departments + 4 Programmes
    const deptDefs = [
      { code: "CS", name: "Computer Science", progCode: "BSC-CS", progName: "B.Sc. Computer Science", hodEmail: primaryHod.email, hodName: primaryHod.fullName, isExistingHod: true },
      { code: "ECE", name: "Electronics & Comm.", progCode: "BSC-ECE", progName: "B.Sc. Electronics", hodEmail: "syn.hod.ece@example.edu", hodName: "Dr. Suresh Nair", isExistingHod: false },
      { code: "ME", name: "Mechanical Engg.", progCode: "BTECH-ME", progName: "B.Tech Mechanical", hodEmail: "syn.hod.me@example.edu", hodName: "Dr. Kavita Iyer", isExistingHod: false },
      { code: "BBA", name: "Business Admin.", progCode: "BBA-GEN", progName: "BBA Management", hodEmail: "syn.hod.bba@example.edu", hodName: "Dr. Rajesh Kulkarni", isExistingHod: false }
    ];

    const hodUsers: Array<typeof primaryHod> = [];
    const depts: Array<InstanceType<typeof DepartmentModel>> = [];
    const progs: Array<InstanceType<typeof ProgrammeModel>> = [];

    for (const d of deptDefs) {
      const hodUser = d.isExistingHod ? primaryHod : await ensureSynUser(d.hodEmail, d.hodName, ["hod"]);
      hodUsers.push(hodUser);

      let dept = await DepartmentModel.findOne({ institutionId: instId, code: d.code });
      if (!dept) {
        dept = await DepartmentModel.create({
          institutionId: instId,
          name: d.name,
          code: d.code,
          hodUserId: hodUser._id,
          status: "active"
        });
        manifest.departments.push(String(dept._id));
      } else if (!dept.hodUserId) {
        dept.hodUserId = hodUser._id;
        await dept.save();
      }
      depts.push(dept);

      let prog = await ProgrammeModel.findOne({ institutionId: instId, code: d.progCode });
      if (!prog) {
        prog = await ProgrammeModel.create({
          institutionId: instId,
          departmentId: dept._id,
          name: d.progName,
          code: d.progCode,
          durationTerms: 6,
          status: "active"
        });
        manifest.programmes.push(String(prog._id));
      }
      progs.push(prog);
    }

    // 4. 6 Semesters + 12 Academic Groups (4 active cohorts x 30 students = 120 + 4 prev-year + 4 archived/lab)
    const ensureGroup = async (
      yearId: Types.ObjectId,
      code: string,
      label: string,
      kind: "semester" | "batch",
      opts: {
        deptId?: Types.ObjectId;
        progId?: Types.ObjectId;
        parentId?: Types.ObjectId;
        coordId?: Types.ObjectId;
        status?: "active" | "archived";
      } = {}
    ) => {
      const existing = await AcademicGroupModel.findOne({ institutionId: instId, academicYearId: yearId, code });
      if (existing) return existing;
      const created = await AcademicGroupModel.create({
        institutionId: instId,
        academicYearId: yearId,
        departmentId: opts.deptId,
        programmeId: opts.progId,
        parentGroupId: opts.parentId,
        coordinatorUserId: opts.coordId,
        kind,
        label,
        code,
        status: opts.status ?? "active"
      });
      manifest.groups.push(String(created._id));
      return created;
    };

    const sem1 = await ensureGroup(prevYear._id, "SEM-1", "Semester I", "semester", { status: "archived" });
    const sem2 = await ensureGroup(prevYear._id, "SEM-2", "Semester II", "semester", { status: "archived" });
    const sem3 = await ensureGroup(currYear._id, "SEM-3", "Semester III", "semester", { status: "active" });
    const sem4 = await ensureGroup(currYear._id, "SEM-4", "Semester IV", "semester", { status: "active" });
    const sem5 = await ensureGroup(currYear._id, "SEM-5", "Semester V", "semester", { status: "active" });
    await ensureGroup(currYear._id, "SEM-6", "Semester VI", "semester", { status: "active" });
    void sem2;

    const activeCohorts = [
      await ensureGroup(currYear._id, "SEM3-A", "CS Semester III · Batch A", "batch", {
        deptId: depts[0]._id, progId: progs[0]._id, parentId: sem3._id, coordId: primaryTeacher._id
      }),
      await ensureGroup(currYear._id, "ECE3-A", "ECE Semester III · Batch A", "batch", {
        deptId: depts[1]._id, progId: progs[1]._id, parentId: sem3._id, coordId: hodUsers[1]._id
      }),
      await ensureGroup(currYear._id, "ME5-A", "ME Semester V · Batch A", "batch", {
        deptId: depts[2]._id, progId: progs[2]._id, parentId: sem5._id, coordId: hodUsers[2]._id
      }),
      await ensureGroup(currYear._id, "BBA4-A", "BBA Semester IV · Batch A", "batch", {
        deptId: depts[3]._id, progId: progs[3]._id, parentId: sem4._id, coordId: hodUsers[3]._id
      })
    ];

    const prevCohorts = [
      await ensureGroup(prevYear._id, "CS1-OLD", "CS Semester I (2025-26)", "batch", {
        deptId: depts[0]._id, progId: progs[0]._id, parentId: sem1._id, status: "archived"
      }),
      await ensureGroup(prevYear._id, "ECE1-OLD", "ECE Semester I (2025-26)", "batch", {
        deptId: depts[1]._id, progId: progs[1]._id, parentId: sem1._id, status: "archived"
      }),
      await ensureGroup(prevYear._id, "ME3-OLD", "ME Semester III (2025-26)", "batch", {
        deptId: depts[2]._id, progId: progs[2]._id, parentId: sem1._id, status: "archived"
      }),
      await ensureGroup(prevYear._id, "BBA2-OLD", "BBA Semester II (2025-26)", "batch", {
        deptId: depts[3]._id, progId: progs[3]._id, parentId: sem2._id, status: "archived"
      })
    ];

    // 4 supplementary lab/elective groups (2 active + 2 archived) -> 12 batch groups total
    await ensureGroup(currYear._id, "CS-ELECT", "CS Cloud Lab Group", "batch", { deptId: depts[0]._id, progId: progs[0]._id, parentId: sem3._id });
    await ensureGroup(currYear._id, "ECE-VLSI", "ECE VLSI Lab Group", "batch", { deptId: depts[1]._id, progId: progs[1]._id, parentId: sem3._id });
    await ensureGroup(currYear._id, "ME-CAD-ARC", "ME Legacy CAD Batch", "batch", { deptId: depts[2]._id, progId: progs[2]._id, parentId: sem5._id, status: "archived" });
    await ensureGroup(currYear._id, "BBA-FIN-ARC", "BBA Legacy Finance Batch", "batch", { deptId: depts[3]._id, progId: progs[3]._id, parentId: sem4._id, status: "archived" });

    // 5. 24 Subjects (6 per dept)
    const subjectNamesByDept: Array<Array<[string, string, number]>> = [
      [
        ["CS-301", "Data Structures", 4], ["CS-302", "Operating Systems", 4], ["CS-303", "Database Systems", 4],
        ["CS-304", "Computer Networks", 3], ["CS-305", "Discrete Mathematics", 3], ["CS-306", "DS Lab Practical", 2]
      ],
      [
        ["EC-301", "Digital Electronics", 4], ["EC-302", "Signals & Systems", 4], ["EC-303", "Analog Circuits", 3],
        ["EC-304", "Microprocessors", 4], ["EC-305", "EM Fields", 3], ["EC-306", "Electronics Lab", 2]
      ],
      [
        ["ME-501", "Thermodynamics", 4], ["ME-502", "Fluid Mechanics", 4], ["ME-503", "Machine Design", 4],
        ["ME-504", "Manufacturing Tech", 3], ["ME-505", "Heat Transfer", 3], ["ME-506", "CAD/CAM Lab", 2]
      ],
      [
        ["BB-401", "Financial Accounting", 4], ["BB-402", "Marketing Management", 3], ["BB-403", "Business Law", 3],
        ["BB-404", "HR Strategy", 3], ["BB-405", "Operations Research", 4], ["BB-406", "Business Analytics Lab", 2]
      ]
    ];

    const subjectsByDept: Array<Array<InstanceType<typeof SubjectModel>>> = [];
    for (let dIdx = 0; dIdx < 4; dIdx++) {
      const list: Array<InstanceType<typeof SubjectModel>> = [];
      for (const [code, name, credits] of subjectNamesByDept[dIdx]) {
        let subj = await SubjectModel.findOne({ institutionId: instId, code });
        if (!subj) {
          subj = await SubjectModel.create({
            institutionId: instId,
            departmentId: depts[dIdx]._id,
            programmeId: progs[dIdx]._id,
            groupId: activeCohorts[dIdx]._id,
            name,
            code,
            credits,
            status: "active"
          });
          manifest.subjects.push(String(subj._id));
        }
        list.push(subj);
      }
      subjectsByDept.push(list);
    }

    // 6. 20 Faculty Profiles (reusing existing teacher@staging.scholia.local as #0)
    const facultyList: Array<InstanceType<typeof FacultyProfileModel>> = [];
    const facultyDesignations = [
      "Assistant Professor", "Associate Professor", "Senior Lecturer", "Professor", "Lab Instructor"
    ];

    for (let i = 0; i < 20; i++) {
      const deptIdx = Math.floor(i / 5);
      const isPrimary = i === 0;
      const empCode = isPrimary ? "FAC-STG-001" : `FAC-${String(201 + i)}`;
      let fac = await FacultyProfileModel.findOne({ institutionId: instId, employeeCode: empCode });
      if (!fac) {
        const facUser = isPrimary
          ? primaryTeacher
          : await ensureSynUser(
              `syn.faculty.${i + 1}@example.edu`,
              deterministicName(i + 10),
              ["teacher"],
              i >= 18 ? "inactive" : "active"
            );
        fac = await FacultyProfileModel.create({
          institutionId: instId,
          userId: facUser._id,
          fullName: facUser.fullName,
          employeeCode: empCode,
          designation: facultyDesignations[i % facultyDesignations.length],
          departmentId: depts[deptIdx]._id,
          email: facUser.email,
          status: i >= 18 ? "archived" : "active"
        });
        manifest.faculty.push(String(fac._id));
      }
      facultyList.push(fac);
    }

    // 7. Teaching Assignments (24 assignments linking all subjects to active cohorts & faculty)
    const assignmentDocs: Array<InstanceType<typeof TeachingAssignmentModel>> = [];
    for (let dIdx = 0; dIdx < 4; dIdx++) {
      for (let sIdx = 0; sIdx < 6; sIdx++) {
        const subj = subjectsByDept[dIdx][sIdx];
        const fac = facultyList[dIdx * 5 + (sIdx % 4)]; // keep faculty 18..19 archived free
        const existing = await TeachingAssignmentModel.findOne({
          institutionId: instId,
          facultyId: fac._id,
          subjectId: subj._id,
          groupId: activeCohorts[dIdx]._id,
          academicYearId: currYear._id
        });
        if (existing) {
          assignmentDocs.push(existing);
          continue;
        }
        const created = await TeachingAssignmentModel.create({
          institutionId: instId,
          facultyId: fac._id,
          teacherUserId: fac.userId,
          subjectId: subj._id,
          groupId: activeCohorts[dIdx]._id,
          academicYearId: currYear._id,
          status: "active"
        });
        manifest.teachingAssignments.push(String(created._id));
        assignmentDocs.push(created);
      }
    }

    // 8. 120 Students (30 per active cohort; index 0 reuses existing STG-001 in CS-3A!)
    const studentsByDept: Array<Array<InstanceType<typeof StudentProfileModel>>> = [[], [], [], []];
    const allStudents: Array<InstanceType<typeof StudentProfileModel>> = [];

    for (let i = 0; i < 120; i++) {
      const deptIdx = Math.floor(i / 30);
      const localIdx = i % 30;
      const isPrimary = i === 0;
      const rollNo = isPrimary ? "STG-001" : `${deptDefs[deptIdx].code}-26-${String(localIdx + 1).padStart(2, "0")}`;
      const isArchived = !isPrimary && localIdx === 29 && deptIdx >= 2; // 2 archived in ME/BBA
      const isAdult = !isPrimary && localIdx >= 24; // 6 adult students per dept (24 total) for consent testing!

      let stu = await StudentProfileModel.findOne({ institutionId: instId, rollNo });
      if (!stu) {
        const stuUser = isPrimary
          ? primaryStudentUser
          : await ensureSynUser(
              `syn.student.${deptDefs[deptIdx].code.toLowerCase()}.${String(localIdx + 1).padStart(2, "0")}@example.edu`,
              deterministicName(i + 40),
              ["student"],
              isArchived ? "inactive" : "active"
            );
        stu = await StudentProfileModel.create({
          institutionId: instId,
          userId: stuUser._id,
          fullName: stuUser.fullName,
          rollNo,
          classLabel: activeCohorts[deptIdx].label,
          departmentId: depts[deptIdx]._id,
          programmeId: progs[deptIdx]._id,
          currentGroupId: activeCohorts[deptIdx]._id,
          email: stuUser.email,
          dob: isAdult ? "2005-04-12" : "2009-08-19",
          isAdult,
          status: isArchived ? "archived" : "active"
        });
        manifest.students.push(String(stu._id));
      } else if (isPrimary) {
        // Align primary staging student cleanly with CS active cohort without modifying email/user
        if (String(stu.currentGroupId) !== String(activeCohorts[0]._id)) {
          stu.currentGroupId = activeCohorts[0]._id;
          stu.departmentId = depts[0]._id;
          stu.programmeId = progs[0]._id;
          stu.classLabel = activeCohorts[0].label;
          await stu.save();
        }
      }
      studentsByDept[deptIdx].push(stu);
      allStudents.push(stu);

      // Enrollments across 2 academic years (2025-26 promoted + 2026-27 active/archived)
      const prevEnr = await StudentEnrollmentModel.findOne({
        institutionId: instId,
        studentId: stu._id,
        academicYearId: prevYear._id
      });
      if (!prevEnr) {
        const created = await StudentEnrollmentModel.create({
          institutionId: instId,
          studentId: stu._id,
          academicYearId: prevYear._id,
          groupId: prevCohorts[deptIdx]._id,
          rollNoInYear: `${deptDefs[deptIdx].code}-25-${String(localIdx + 1).padStart(2, "0")}`,
          status: "promoted"
        });
        manifest.enrollments.push(String(created._id));
      }

      const currEnr = await StudentEnrollmentModel.findOne({
        institutionId: instId,
        studentId: stu._id,
        academicYearId: currYear._id
      });
      if (!currEnr) {
        const created = await StudentEnrollmentModel.create({
          institutionId: instId,
          studentId: stu._id,
          academicYearId: currYear._id,
          groupId: activeCohorts[deptIdx]._id,
          rollNoInYear: rollNo,
          status: isArchived ? "archived" : "active"
        });
        manifest.enrollments.push(String(created._id));
      }
    }

    // 9. 100 Guardian Profiles & Links (reusing parent@staging.scholia.local -> STG-001!)
    // Sibling sharing + adult-student consent states (pending, granted, revoked) + revoked link
    for (let g = 0; g < 100; g++) {
      const isPrimaryParent = g === 0;
      const gUser = isPrimaryParent
        ? primaryParent
        : await ensureSynUser(
            `syn.guardian.${String(g + 1).padStart(3, "0")}@example.edu`,
            deterministicName(g + 150),
            ["parent"]
          );
      const stu = allStudents[g];
      const existingLink = await GuardianLinkModel.findOne({
        institutionId: instId,
        guardianUserId: gUser._id,
        studentId: stu._id
      });
      if (!existingLink) {
        let consentStatus: "not_required" | "pending" | "granted" | "revoked" = "not_required";
        let linkStatus: "active" | "revoked" = "active";
        if (stu.isAdult) {
          consentStatus = g % 3 === 0 ? "granted" : g % 3 === 1 ? "pending" : "revoked";
        }
        if (g === 99) {
          linkStatus = "revoked";
        }
        const created = await GuardianLinkModel.create({
          institutionId: instId,
          guardianUserId: gUser._id,
          studentId: stu._id,
          relationship: g % 2 === 0 ? "mother" : "father",
          consentStatus,
          status: linkStatus,
          verifiedByUserId: admin._id,
          ...(linkStatus === "revoked" ? { revokedAt: new Date() } : {})
        });
        manifest.guardianLinks.push(String(created._id));
      }

      // Sibling link example: guardian #1 also linked to student #100
      if (g === 1 && allStudents[100]) {
        const sib = allStudents[100];
        const sibExists = await GuardianLinkModel.findOne({
          institutionId: instId,
          guardianUserId: gUser._id,
          studentId: sib._id
        });
        if (!sibExists) {
          const created = await GuardianLinkModel.create({
            institutionId: instId,
            guardianUserId: gUser._id,
            studentId: sib._id,
            relationship: "father",
            consentStatus: sib.isAdult ? "granted" : "not_required",
            status: "active",
            verifiedByUserId: admin._id
          });
          manifest.guardianLinks.push(String(created._id));
        }
      }
    }

    // 10. 150 Conflict-Free Timetable Entries (incl. 4 cancelled slots)
    const timeSlots: Array<[number, number, "class" | "lab" | "break"]> = [
      [540, 600, "class"], // 09:00-10:00
      [600, 660, "class"], // 10:00-11:00
      [660, 675, "break"], // 11:00-11:15
      [675, 735, "class"], // 11:15-12:15
      [735, 795, "class"], // 12:15-13:15
      [840, 900, "class"], // 14:00-15:00
      [900, 960, "lab"]    // 15:00-16:00
    ];
    let timetableCount = 0;
    const ttDocs: Array<Record<string, unknown>> = [];
    for (let dIdx = 0; dIdx < 4; dIdx++) {
      for (let day = 1; day <= 6 && timetableCount < 150; day++) {
        for (let sl = 0; sl < timeSlots.length && timetableCount < 150; sl++) {
          // Stagger Saturday slots so total lands cleanly at 150
          if (day === 6 && sl > 3) continue;
          const [startMinutes, endMinutes, slotType] = timeSlots[sl];
          const sIdx = slotType === "lab" ? 5 : (day + sl) % 5;
          const subj = subjectsByDept[dIdx][sIdx];
          const fac = facultyList[dIdx * 5 + (sIdx % 4)];
          const room = slotType === "break" ? `BREAK-${deptDefs[dIdx].code}` : `${deptDefs[dIdx].code}-${101 + sl + day}`;
          const status = timetableCount % 37 === 0 ? "cancelled" : "active";
          ttDocs.push({
            institutionId: instId,
            academicYearId: currYear._id,
            groupId: activeCohorts[dIdx]._id,
            subjectId: subj._id,
            facultyId: fac._id,
            teacherUserId: fac.userId,
            dayOfWeek: day,
            startMinutes,
            endMinutes,
            room,
            slotType,
            effectiveFrom: "2026-06-01",
            effectiveTo: "2027-04-30",
            status
          });
          timetableCount++;
        }
      }
    }
    const insertedTt = await TimetableEntryModel.insertMany(ttDocs);
    manifest.timetable.push(...insertedTt.map((x) => String(x._id)));

    // 11. 120 Attendance Sessions x 30 students = 3,600 attendance records
    // Includes present/absent/late/excused, students below 75% threshold, submitted/locked/draft/cancelled
    const attDocs: Array<Record<string, unknown>> = [];
    for (let dIdx = 0; dIdx < 4; dIdx++) {
      const cohortStudents = studentsByDept[dIdx];
      for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
        const date = addDaysIso(today, -(dayOffset + 1));
        const subj = subjectsByDept[dIdx][dayOffset % 5];
        const fac = facultyList[dIdx * 5 + (dayOffset % 4)];
        const periodLabel = `Period ${(dayOffset % 4) + 1}`;
        const sessionStatus: "draft" | "submitted" | "locked" | "cancelled" =
          dayOffset === 0 ? "draft" : dayOffset === 29 ? "cancelled" : dayOffset < 10 ? "submitted" : "locked";

        const entries = cohortStudents.map((stu, sIdx) => {
          // Bottom 5 students per cohort (indices 25..29) intentionally < 75% attendance
          const hash = (dayOffset * 13 + sIdx * 7 + dIdx * 3) % 20;
          let st: "present" | "absent" | "late" | "excused";
          if (sIdx >= 25) {
            st = hash < 11 ? "present" : hash < 18 ? "absent" : "late"; // ~60% attendance
          } else if (sIdx < 8) {
            st = hash === 0 ? "late" : "present"; // ~95-100%
          } else {
            st = hash < 15 ? "present" : hash < 17 ? "late" : hash === 17 ? "excused" : "absent";
          }
          return {
            studentId: stu._id,
            status: st,
            ...(st === "excused" ? { remark: "Approved medical/event excuse" } : {})
          };
        });

        attDocs.push({
          institutionId: instId,
          academicYearId: currYear._id,
          groupId: activeCohorts[dIdx]._id,
          subjectId: subj._id,
          recordedByUserId: fac.userId ?? primaryTeacher._id,
          date,
          periodLabel,
          status: sessionStatus,
          entries,
          ...(dayOffset === 5 ? { correctionNote: "Corrected late arrival roll call per HOD review", reviewedByUserId: hodUsers[dIdx]._id } : {})
        });
      }
    }
    const insertedAtt = await AttendanceSessionModel.insertMany(attDocs);
    manifest.attendanceSessions.push(...insertedAtt.map((x) => String(x._id)));

    // 12. 44 Assessments x 30 students = 1,320 marks records
    // Covers term, internal, practical, semester & draft/submitted/returned/approved/published states
    const assessStatuses: Array<"published" | "approved" | "submitted" | "returned" | "draft"> = [
      "published", "published", "published", "published", "published", "published",
      "approved", "approved", "submitted", "returned", "draft"
    ];
    const assessTypes: Array<"internal" | "term" | "practical" | "semester"> = [
      "internal", "term", "practical", "semester"
    ];
    const assessDocs: Array<Record<string, unknown>> = [];

    for (let dIdx = 0; dIdx < 4; dIdx++) {
      const cohortStudents = studentsByDept[dIdx];
      for (let a = 0; a < 11; a++) {
        const subj = subjectsByDept[dIdx][a % 6];
        const fac = facultyList[dIdx * 5 + (a % 4)];
        const status = assessStatuses[a];
        const assessmentType = assessTypes[a % 4];
        const maxMarks = assessmentType === "internal" ? 30 : assessmentType === "practical" ? 50 : 100;
        const passingMarks = Math.round(maxMarks * 0.4);
        const date = addDaysIso(today, -(65 - a * 5));

        const marks = cohortStudents.map((stu, sIdx) => {
          if ((a + sIdx) % 29 === 0) {
            return { studentId: stu._id, attendanceState: "absent" as const, remark: "Medical leave" };
          }
          if (status === "draft" && sIdx >= 27) {
            return { studentId: stu._id, attendanceState: "not_assessed" as const };
          }
          // High (0..7), Average (8..23), Low (24..29) performance tiers
          let pct: number;
          if (sIdx < 8) pct = 0.82 + ((sIdx + a) % 15) * 0.01;
          else if (sIdx < 24) pct = 0.56 + ((sIdx * 3 + a) % 22) * 0.01;
          else pct = 0.24 + ((sIdx + a) % 18) * 0.01;
          return {
            studentId: stu._id,
            marksObtained: Math.min(maxMarks, Math.round(maxMarks * pct)),
            attendanceState: "present" as const
          };
        });

        assessDocs.push({
          institutionId: instId,
          academicYearId: currYear._id,
          groupId: activeCohorts[dIdx]._id,
          subjectId: subj._id,
          createdByUserId: fac.userId ?? primaryTeacher._id,
          title: `${subj.name} — ${assessmentType.charAt(0).toUpperCase() + assessmentType.slice(1)} ${a + 1}`,
          assessmentType,
          date,
          maxMarks,
          passingMarks,
          status,
          marks,
          correctionHistory:
            a === 0
              ? [
                  {
                    correctedByUserId: hodUsers[dIdx]._id,
                    reason: "Verified re-totaling on section B script",
                    previousRowCount: 30,
                    newRowCount: 30,
                    correctedAt: new Date()
                  }
                ]
              : [],
          ...(status === "returned" ? { reviewComment: "Please verify absent flags before resubmitting.", reviewedByUserId: hodUsers[dIdx]._id } : {}),
          ...(status === "approved" || status === "published" ? { reviewedByUserId: hodUsers[dIdx]._id } : {}),
          ...(status === "published" ? { publishedAt: new Date() } : {})
        });
      }
    }
    const insertedAssess = await AssessmentModel.insertMany(assessDocs);
    manifest.assessments.push(...insertedAssess.map((x) => String(x._id)));

    // 13. 30 Assignments (upcoming, completed, overdue; draft/published/closed) + ~180 Submissions
    const assignDocs: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 30; i++) {
      const dIdx = i % 4;
      const subj = subjectsByDept[dIdx][i % 6];
      const fac = facultyList[dIdx * 5 + (i % 4)];
      const status: "draft" | "published" | "closed" = i < 4 ? "draft" : i < 22 ? "published" : "closed";
      const dueDate =
        i < 12 ? addDaysIso(today, 3 + (i % 14)) : addDaysIso(today, -(2 + (i % 20)));
      assignDocs.push({
        institutionId: instId,
        groupId: activeCohorts[dIdx]._id,
        subjectId: subj._id,
        createdByUserId: fac.userId ?? primaryTeacher._id,
        title: `${subj.code} Assignment ${Math.floor(i / 4) + 1}: Applied Lab Report`,
        instructions: `Submit a concise written summary and an optional reference URL covering unit ${1 + (i % 4)} concepts for ${subj.name}.`,
        dueDate,
        maxMarks: 20,
        status
      });
    }
    const insertedAssign = await AssignmentModel.insertMany(assignDocs);
    manifest.assignments.push(...insertedAssign.map((x) => String(x._id)));

    const subDocs: Array<Record<string, unknown>> = [];
    for (let i = 0; i < insertedAssign.length; i++) {
      const assign = insertedAssign[i];
      if (assign.status === "draft") continue;
      const dIdx = i % 4;
      const cohortStudents = studentsByDept[dIdx];
      // 7 submissions per published/closed assignment (~182 total, includes primary student!)
      for (let k = 0; k < 7; k++) {
        const stu = cohortStudents[k];
        const status: "submitted" | "resubmission_requested" | "reviewed" =
          k < 3 ? "reviewed" : k < 5 ? "submitted" : "resubmission_requested";
        subDocs.push({
          institutionId: instId,
          assignmentId: assign._id,
          studentId: stu._id,
          submittedByUserId: stu.userId ?? primaryStudentUser._id,
          content: `Completed write-up for "${assign.title}" covering key formulas, observations, and conclusions.`,
          externalUrl: `https://example.edu/scholia-submissions/${i + 1}-${k + 1}`,
          status,
          ...(status === "reviewed" ? { marksAwarded: 14 + ((i + k) % 7), feedback: "Clear analysis and structured citations.", reviewedByUserId: facultyList[dIdx * 5].userId } : {}),
          ...(status === "resubmission_requested" ? { feedback: "Expand the methodology section with diagram notes.", reviewedByUserId: facultyList[dIdx * 5].userId } : {})
        });
      }
    }
    const insertedSubs = await SubmissionModel.insertMany(subDocs);
    manifest.submissions.push(...insertedSubs.map((x) => String(x._id)));

    // 14. 25 Leave Requests (9 pending, 9 approved, 4 rejected, 3 cancelled)
    const leaveDocs: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 25; i++) {
      const stu = allStudents[i < 2 ? 0 : i * 4]; // Ensure STG-001 has visible leaves
      const status: "pending" | "approved" | "rejected" | "cancelled" =
        i < 9 ? "pending" : i < 18 ? "approved" : i < 22 ? "rejected" : "cancelled";
      const startDate = addDaysIso(today, i < 9 ? 2 + i : -(5 + i));
      const endDate = addDaysIso(startDate, 1 + (i % 3));
      leaveDocs.push({
        institutionId: instId,
        studentId: stu._id,
        requestedByUserId: stu.userId ?? primaryStudentUser._id,
        startDate,
        endDate,
        reason:
          i % 3 === 0
            ? "Medical recovery and doctor follow-up appointment."
            : i % 3 === 1
              ? "Inter-college technical symposium participation."
              : "Family function out of town.",
        status,
        ...(status !== "pending" && status !== "cancelled"
          ? {
              reviewerUserId: hodUsers[Math.floor((i * 4) / 30) % 4]._id,
              reviewerComment: status === "approved" ? "Approved. Coordinate missed lab notes." : "Overlaps with scheduled practical evaluation."
            }
          : {})
      });
    }
    const insertedLeaves = await LeaveRequestModel.insertMany(leaveDocs);
    manifest.leaves.push(...insertedLeaves.map((x) => String(x._id)));

    // 15. 20 Notices (institution/department/group/role, pinned, draft/published/archived/expired)
    const noticeDocs: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 20; i++) {
      const audienceType: "institution" | "department" | "group" | "role" =
        i < 7 ? "institution" : i < 12 ? "department" : i < 16 ? "group" : "role";
      const status: "draft" | "published" | "archived" = i === 18 ? "draft" : i === 19 ? "archived" : "published";
      noticeDocs.push({
        institutionId: instId,
        authorUserId: i < 10 ? principal._id : hodUsers[i % 4]._id,
        title: `Academic Circular #${i + 1}: ${
          audienceType === "institution" ? "Campus-wide Schedule Update" :
          audienceType === "department" ? `${deptDefs[i % 4].code} Department Briefing` :
          audienceType === "group" ? "Batch Lab & Submission Reminder" :
          "Staff & Family Portal Notice"
        }`,
        body: "Please review the updated academic schedule, submission deadlines, and attendance guidelines inside your Scholia workspace.",
        audienceType,
        ...(audienceType === "department" ? { audienceId: depts[i % 4]._id } : {}),
        ...(audienceType === "group" ? { audienceId: activeCohorts[i % 4]._id } : {}),
        ...(audienceType === "role" ? { audienceRole: i % 2 === 0 ? "teacher" : "parent" } : {}),
        priority: i % 4 === 0 ? "important" : "normal",
        pinned: i < 2,
        ...(i === 17 ? { expiresAt: addDaysIso(today, -3) } : { expiresAt: addDaysIso(today, 45) }),
        status,
        ...(status === "archived" ? { archivedAt: new Date() } : {}),
        readByUserIds: i < 5 ? [admin._id, principal._id] : []
      });
    }
    const insertedNotices = await NoticeModel.insertMany(noticeDocs);
    manifest.notices.push(...insertedNotices.map((x) => String(x._id)));

    // 16. 15 Calendar Holidays & Events
    const eventDefs: Array<[string, number, "holiday" | "event" | "exam_window", string]> = [
      ["Republic Day Holiday", -20, "holiday", "Campus closed for national holiday."],
      ["Orientation & Induction", -15, "event", "Welcome assembly for active semester batches."],
      ["Mid-Term Internal Window", -5, "exam_window", "Internal assessments across all four departments."],
      ["Annual Science Symposium", 4, "event", "Student project showcase and poster presentations."],
      ["Holi Festival Break", 9, "holiday", "Institutional holiday."],
      ["Faculty Development Workshop", 12, "event", "Curriculum review and grading moderation session."],
      ["Practical Lab Assessment Week", 18, "exam_window", "Hands-on lab evaluations for CS, ECE, ME, and BBA."],
      ["Guest Lecture: Systems Design", 22, "event", "Open seminar for Semester III & V cohorts."],
      ["Parent-Teacher Conference", 28, "event", "Scheduled academic review meetings with guardians."],
      ["Founders Day Celebration", 35, "event", "Annual campus cultural and academic awards day."],
      ["Spring Study Break", 42, "holiday", "Self-study preparation recess."],
      ["Final Theory Exams Start", 48, "exam_window", "End-semester written examinations begin."],
      ["Final Theory Exams End", 58, "exam_window", "Concluding examination date."],
      ["Result Moderation Committee", 64, "event", "HOD & Principal sign-off prior to publication."],
      ["Academic Year Closing", 75, "event", "Term promotion and archive rollover." ]
    ];
    const insertedHolidays = await HolidayEventModel.insertMany(
      eventDefs.map(([title, offset, kind, description]) => ({
        institutionId: instId,
        title,
        date: addDaysIso(today, offset),
        kind,
        description
      }))
    );
    manifest.holidays.push(...insertedHolidays.map((x) => String(x._id)));

    // 17. 4 Invitations (hashed tokens only — never stores plaintext!)
    const invDocs = [
      { email: "syn.invite.pending1@example.edu", fullName: "Nisha Verma", roles: ["teacher"], expiresAt: new Date(Date.now() + 7 * 86400_000) },
      { email: "syn.invite.pending2@example.edu", fullName: "Vikram Rao", roles: ["parent"], expiresAt: new Date(Date.now() + 7 * 86400_000) },
      { email: "syn.invite.accepted@example.edu", fullName: "Priya Menon", roles: ["student"], expiresAt: new Date(Date.now() + 7 * 86400_000), acceptedAt: new Date() },
      { email: "syn.invite.revoked@example.edu", fullName: "Karan Joshi", roles: ["teacher"], expiresAt: new Date(Date.now() + 7 * 86400_000), revokedAt: new Date() }
    ].map((x) => ({
      institutionId: instId,
      createdByUserId: admin._id,
      tokenHash: sha256(randomBytes(32).toString("hex")),
      ...x
    }));
    const insertedInv = await InvitationModel.insertMany(invDocs);
    manifest.invitations.push(...insertedInv.map((x) => String(x._id)));

    // 18. 12 Redacted Audit Log Entries
    const auditEntries = Array.from({ length: 12 }, (_, idx) => ({
      institutionId: instId,
      actorUserId: idx % 3 === 0 ? admin._id : idx % 3 === 1 ? principal._id : primaryHod._id,
      actorRoles: idx % 3 === 0 ? ["administrator"] : idx % 3 === 1 ? ["principal"] : ["hod"],
      action: [
        "attendance.session.locked",
        "assessment.published",
        "leave.approved",
        "notice.published",
        "guardian.link.verified",
        "invitation.issued"
      ][idx % 6],
      resourceType: ["AttendanceSession", "Assessment", "LeaveRequest", "Notice", "GuardianLink", "Invitation"][idx % 6],
      outcome: idx === 11 ? "denied" : "success",
      metadata: { syntheticBatch: MANIFEST_ID, sampleIndex: idx + 1 }
    }));
    const insertedAudit = await AuditLogModel.insertMany(auditEntries);
    manifest.auditLogs.push(...insertedAudit.map((x) => String(x._id)));

    // Store surgical cleanup manifest (separate from deleted synthetic auditLogs)
    await AuditLogModel.create({
      institutionId: instId,
      actorUserId: admin._id,
      actorRoles: ["administrator"],
      action: MANIFEST_ACTION,
      resourceType: "SeedManifest",
      resourceId: MANIFEST_ID,
      outcome: "success",
      metadata: { ids: manifest }
    });

    console.log(
      JSON.stringify(
        {
          status: "SEEDED_COMPLETE",
          database: dbName,
          manifestId: MANIFEST_ID,
          institution: { name: institution.name, code: institution.code, type: institution.type },
          summary: {
            academicYears: 2,
            departments: depts.length,
            programmes: progs.length,
            academicGroups: 12,
            semesters: 6,
            subjects: 24,
            hods: 4,
            facultyProfiles: facultyList.length,
            teachingAssignments: assignmentDocs.length,
            students: allStudents.length,
            enrollments: 240,
            guardianLinks: manifest.guardianLinks.length,
            timetableEntries: insertedTt.length,
            attendanceSessions: insertedAtt.length,
            attendanceRecords: insertedAtt.length * 30,
            assessments: insertedAssess.length,
            marksRecords: insertedAssess.length * 30,
            assignments: insertedAssign.length,
            submissions: insertedSubs.length,
            leaveRequests: insertedLeaves.length,
            notices: insertedNotices.length,
            calendarEvents: insertedHolidays.length,
            invitations: insertedInv.length,
            auditLogs: insertedAudit.length
          },
          preservedAccounts: [
            admin.email,
            principal.email,
            primaryHod.email,
            primaryTeacher.email,
            primaryStudentUser.email,
            primaryParent.email
          ],
          cleanupCommand: "npx tsx scripts/seed-staging-dataset.ts --cleanup-synthetic --confirm-staging"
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
  console.error("Staging seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
