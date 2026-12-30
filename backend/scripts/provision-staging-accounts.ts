import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import {
  AcademicGroupModel,
  AcademicYearModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  ProgrammeModel,
  StudentEnrollmentModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../src/modules/core/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Owner-operated idempotent provisioning script for the 6 authenticated staging accounts.
 *
 * Security invariants:
 * - Strictly refuses any URI that is not explicitly `scholia_staging` (or loopback for local verification).
 * - Requires explicit `--confirm-staging` flag before connecting.
 * - NEVER modifies, resets, or touches the existing staging administrator or enrolled MFA factor.
 * - NEVER writes passwords to disk, logs, or version control; generated passwords print ONLY to stdout.
 * - Generates unique cryptographically strong 24-char passwords (OWASP scrypt(65536, 8, 2)).
 * - Zero HTTP endpoint exposure; never imported by runtime application code.
 *
 * Usage (owner's private terminal, inside sms/backend/):
 *   $env:MONGODB_URI = "<YOUR-SCHOLIA-STAGING-URI>"
 *   npx tsx scripts/provision-staging-accounts.ts --confirm-staging
 *
 * Optional flags:
 *   --rotate-non-admin   Regenerate passwords for the 5 non-admin staging accounts (still never touches admin/MFA).
 *   --institution-code=X Target a specific institution code if multiple exist in staging.
 */

const STAGING_ACCOUNTS = [
  {
    key: "principal",
    email: "principal@staging.scholia.local",
    fullName: "Dr. Meera Kulkarni",
    roles: ["principal"] as const
  },
  {
    key: "hod",
    email: "hod@staging.scholia.local",
    fullName: "Prof. Arvind Deshmukh",
    roles: ["hod"] as const
  },
  {
    key: "teacher",
    email: "teacher@staging.scholia.local",
    fullName: "Ananya Verma",
    roles: ["teacher"] as const
  },
  {
    key: "student",
    email: "student@staging.scholia.local",
    fullName: "Rohan Sharma",
    roles: ["student"] as const
  },
  {
    key: "parent",
    email: "parent@staging.scholia.local",
    fullName: "Kavita Sharma",
    roles: ["parent"] as const
  }
];

function extractDbName(uri: string): string {
  try {
    const parsed = new URL(uri);
    return parsed.pathname.replace(/^\//, "").split("?")[0] || "";
  } catch {
    return "";
  }
}

function generateStrongPassword(): string {
  return `${randomBytes(16).toString("base64url")}!A9`;
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const confirmed = args.includes("--confirm-staging");
  const rotateNonAdmin = args.includes("--rotate-non-admin");
  const institutionCodeArg = args
    .find((a) => a.startsWith("--institution-code="))
    ?.split("=")[1]
    ?.trim()
    .toUpperCase();

  if (!confirmed) {
    throw new Error(
      "Safety stop: pass --confirm-staging explicitly to confirm you are targeting the isolated scholia_staging database."
    );
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("Missing MONGODB_URI environment variable.");
  }

  const dbName = extractDbName(uri);
  const isLoopback = uri.startsWith("mongodb://127.0.0.1:") || uri.startsWith("mongodb://localhost:");
  const isExactStagingDb = dbName === "scholia_staging";

  if (!isExactStagingDb && !isLoopback) {
    throw new Error(
      `Safety stop: refusing database "${dbName || "(unknown)"}". This script only runs against "scholia_staging" (or loopback for local verification).`
    );
  }

  if (dbName === "scholia_prod" || dbName === "studentDB") {
    throw new Error(`Safety stop: refusing forbidden database "${dbName}".`);
  }

  await mongoose.connect(uri);
  try {
    const institutionQuery = institutionCodeArg
      ? { code: institutionCodeArg, status: "active" }
      : { status: "active" };
    const institution = await InstitutionModel.findOne(institutionQuery).sort({ createdAt: 1 });
    if (!institution) {
      throw new Error(
        "No active institution found in staging. Run bootstrap-admin.ts first to create the institution and administrator."
      );
    }

    const admin = await UserModel.findOne({
      institutionId: institution._id,
      roles: "administrator",
      status: "active"
    }).sort({ createdAt: 1 });
    if (!admin) {
      throw new Error(
        `No active administrator found for institution "${institution.code}". Existing admin is required and preserved untouched.`
      );
    }

    const credentialsReport: Array<{
      role: string;
      email: string;
      status: "preserved" | "existing" | "created" | "rotated";
      temporaryPassword?: string;
    }> = [
      {
        role: "administrator",
        email: admin.email,
        status: "preserved"
      }
    ];

    const userMap: Record<string, mongoose.Types.ObjectId> = {
      administrator: admin._id
    };

    for (const acct of STAGING_ACCOUNTS) {
      const existing = await UserModel.findOne({
        institutionId: institution._id,
        email: acct.email
      });

      if (existing) {
        if (rotateNonAdmin) {
          const nextPassword = generateStrongPassword();
          existing.passwordHash = await hashPassword(nextPassword);
          existing.status = "active";
          existing.passwordChangedAt = new Date();
          await existing.save();
          credentialsReport.push({
            role: acct.key,
            email: acct.email,
            status: "rotated",
            temporaryPassword: nextPassword
          });
        } else {
          credentialsReport.push({
            role: acct.key,
            email: acct.email,
            status: "existing"
          });
        }
        userMap[acct.key] = existing._id;
        continue;
      }

      const password = generateStrongPassword();
      const passwordHash = await hashPassword(password);
      const created = await UserModel.create({
        institutionId: institution._id,
        email: acct.email,
        fullName: acct.fullName,
        passwordHash,
        roles: [...acct.roles],
        status: "active",
        mustChangePassword: false
      });
      userMap[acct.key] = created._id;
      credentialsReport.push({
        role: acct.key,
        email: acct.email,
        status: "created",
        temporaryPassword: password
      });
    }

    // Wire idempotent academic hierarchy and role relationships for realistic dashboard verification
    let academicYear = await AcademicYearModel.findOne({
      institutionId: institution._id,
      label: "2026-27"
    });
    if (!academicYear) {
      academicYear = await AcademicYearModel.create({
        institutionId: institution._id,
        label: "2026-27",
        startsOn: "2026-06-01",
        endsOn: "2027-04-30",
        isCurrent: true,
        status: "active"
      });
    }
    if (!institution.activeAcademicYearId) {
      institution.activeAcademicYearId = academicYear._id;
      await institution.save();
    }

    let department = await DepartmentModel.findOne({
      institutionId: institution._id,
      code: institution.type === "college" ? "CS" : "SCI"
    });
    if (!department) {
      department = await DepartmentModel.create({
        institutionId: institution._id,
        name: institution.type === "college" ? "Computer Science" : "Science & Mathematics",
        code: institution.type === "college" ? "CS" : "SCI",
        hodUserId: userMap.hod,
        status: "active"
      });
    } else if (!department.hodUserId) {
      department.hodUserId = userMap.hod;
      await department.save();
    }

    let programmeId: mongoose.Types.ObjectId | undefined;
    if (institution.type === "college") {
      let programme = await ProgrammeModel.findOne({
        institutionId: institution._id,
        code: "BSC-CS"
      });
      if (!programme) {
        programme = await ProgrammeModel.create({
          institutionId: institution._id,
          departmentId: department._id,
          name: "B.Sc. Computer Science",
          code: "BSC-CS",
          durationTerms: 6,
          status: "active"
        });
      }
      programmeId = programme._id;
    }

    const groupCode = institution.type === "college" ? "SEM3-A" : "G10-A";
    const groupLabel = institution.type === "college" ? "Semester III · Batch A" : "Grade 10 · Section A";
    let group = await AcademicGroupModel.findOne({
      institutionId: institution._id,
      academicYearId: academicYear._id,
      code: groupCode
    });
    if (!group) {
      group = await AcademicGroupModel.create({
        institutionId: institution._id,
        academicYearId: academicYear._id,
        departmentId: department._id,
        ...(programmeId ? { programmeId } : {}),
        kind: institution.type === "college" ? "semester" : "section",
        coordinatorUserId: userMap.teacher,
        label: groupLabel,
        code: groupCode,
        status: "active"
      });
    }

    const subjectCode = institution.type === "college" ? "CS-301" : "MAT-101";
    const subjectName = institution.type === "college" ? "Data Structures" : "Mathematics";
    let subject = await SubjectModel.findOne({
      institutionId: institution._id,
      code: subjectCode
    });
    if (!subject) {
      subject = await SubjectModel.create({
        institutionId: institution._id,
        departmentId: department._id,
        ...(programmeId ? { programmeId } : {}),
        groupId: group._id,
        name: subjectName,
        code: subjectCode,
        credits: institution.type === "college" ? 4 : 1,
        status: "active"
      });
    }

    let faculty = await FacultyProfileModel.findOne({
      institutionId: institution._id,
      employeeCode: "FAC-STG-001"
    });
    if (!faculty) {
      faculty = await FacultyProfileModel.create({
        institutionId: institution._id,
        userId: userMap.teacher,
        fullName: "Ananya Verma",
        employeeCode: "FAC-STG-001",
        designation: institution.type === "college" ? "Assistant Professor" : "Senior Teacher",
        departmentId: department._id,
        email: "teacher@staging.scholia.local",
        status: "active"
      });
    }

    const existingAssignment = await TeachingAssignmentModel.findOne({
      institutionId: institution._id,
      facultyId: faculty._id,
      subjectId: subject._id,
      groupId: group._id,
      academicYearId: academicYear._id
    });
    if (!existingAssignment) {
      await TeachingAssignmentModel.create({
        institutionId: institution._id,
        facultyId: faculty._id,
        teacherUserId: userMap.teacher,
        subjectId: subject._id,
        groupId: group._id,
        academicYearId: academicYear._id,
        status: "active"
      });
    }

    let student = await StudentProfileModel.findOne({
      institutionId: institution._id,
      rollNo: "STG-001"
    });
    if (!student) {
      student = await StudentProfileModel.create({
        institutionId: institution._id,
        userId: userMap.student,
        fullName: "Rohan Sharma",
        rollNo: "STG-001",
        classLabel: groupLabel,
        departmentId: department._id,
        ...(programmeId ? { programmeId } : {}),
        currentGroupId: group._id,
        email: "student@staging.scholia.local",
        isAdult: false,
        status: "active"
      });
    }

    const existingEnrollment = await StudentEnrollmentModel.findOne({
      institutionId: institution._id,
      studentId: student._id,
      academicYearId: academicYear._id
    });
    if (!existingEnrollment) {
      await StudentEnrollmentModel.create({
        institutionId: institution._id,
        studentId: student._id,
        academicYearId: academicYear._id,
        groupId: group._id,
        rollNoInYear: "STG-001",
        status: "active"
      });
    }

    const existingGuardianLink = await GuardianLinkModel.findOne({
      institutionId: institution._id,
      guardianUserId: userMap.parent,
      studentId: student._id
    });
    if (!existingGuardianLink) {
      await GuardianLinkModel.create({
        institutionId: institution._id,
        guardianUserId: userMap.parent,
        studentId: student._id,
        relationship: "mother",
        consentStatus: "not_required",
        status: "active",
        verifiedByUserId: admin._id
      });
    }

    console.log(
      JSON.stringify(
        {
          status: "STAGING_ACCOUNTS_READY",
          database: dbName,
          institution: {
            name: institution.name,
            code: institution.code,
            type: institution.type
          },
          academicLinks: {
            academicYear: academicYear.label,
            department: department.code,
            group: group.code,
            subject: subject.code,
            studentRollNo: student.rollNo,
            facultyCode: faculty.employeeCode,
            guardianLinked: true
          },
          accounts: credentialsReport,
          securityNote:
            "Store any newly generated temporaryPassword values in your private password manager and clear terminal history. Administrator account and enrolled MFA were untouched."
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
  console.error("Staging provisioning failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
