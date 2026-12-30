import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import type { InstitutionType, PlatformRole } from "../../config/rbac.js";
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
} from "../core/models.js";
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
} from "../operations/models.js";
import { hashPassword } from "../../utilities/crypto.js";

export const SANDBOX_TTL_DAYS = 7;

export function getSandboxMaxActive(): number {
  const raw = Number(process.env.SANDBOX_MAX_ACTIVE);
  return Number.isFinite(raw) && raw >= 1 && raw <= 500 ? Math.floor(raw) : 50;
}

export interface SandboxPersonaDef {
  role: PlatformRole;
  fullName: string;
  displayEmail: string;
  internalSlug: string;
}

export const SANDBOX_PERSONAS: readonly SandboxPersonaDef[] = [
  { role: "administrator", fullName: "Scholia Demo Administrator", displayEmail: "admin@scholia.example", internalSlug: "admin" },
  { role: "principal", fullName: "Dr. Ananya Mehta", displayEmail: "ananya.mehta@scholia.example", internalSlug: "ananya.mehta" },
  { role: "hod", fullName: "Rohan Shah", displayEmail: "rohan.shah@scholia.example", internalSlug: "rohan.shah" },
  { role: "teacher", fullName: "Priya Desai", displayEmail: "priya.desai@scholia.example", internalSlug: "priya.desai" },
  { role: "student", fullName: "Aarav Joshi", displayEmail: "aarav.joshi@scholia.example", internalSlug: "aarav.joshi" },
  { role: "parent", fullName: "Rajesh Joshi", displayEmail: "rajesh.joshi@scholia.example", internalSlug: "rajesh.joshi" }
] as const;

function addDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function sha256(val: string): string {
  return createHash("sha256").update(val).digest("hex");
}

function makeInternalEmail(personaSlug: string, workspaceSlug: string): string {
  return `${personaSlug}.${workspaceSlug}@sandbox.scholia.example`;
}

/**
 * Deletes ONLY records belonging to an explicitly verified ephemeral sandbox institution.
 * Hard-locked against MAIN, DEMO-ACADEMY, or any institution where isSandbox !== true.
 */
export async function deleteSandboxInstitution(institutionId: Types.ObjectId | string): Promise<boolean> {
  const inst = await InstitutionModel.findById(institutionId).lean();
  if (!inst) return false;
  if (inst.isSandbox !== true) return false;
  if (!inst.code.startsWith("SBX-") || inst.code === "MAIN" || inst.code === "DEMO-ACADEMY") {
    return false;
  }

  const instId = inst._id;
  await Promise.all([
    SubmissionModel.deleteMany({ institutionId: instId }),
    AssignmentModel.deleteMany({ institutionId: instId }),
    AssessmentModel.deleteMany({ institutionId: instId }),
    AttendanceSessionModel.deleteMany({ institutionId: instId }),
    TimetableEntryModel.deleteMany({ institutionId: instId }),
    LeaveRequestModel.deleteMany({ institutionId: instId }),
    NoticeModel.deleteMany({ institutionId: instId }),
    HolidayEventModel.deleteMany({ institutionId: instId }),
    InvitationModel.deleteMany({ institutionId: instId }),
    GuardianLinkModel.deleteMany({ institutionId: instId }),
    StudentEnrollmentModel.deleteMany({ institutionId: instId }),
    TeachingAssignmentModel.deleteMany({ institutionId: instId }),
    StudentProfileModel.deleteMany({ institutionId: instId }),
    FacultyProfileModel.deleteMany({ institutionId: instId }),
    SubjectModel.deleteMany({ institutionId: instId }),
    AcademicGroupModel.deleteMany({ institutionId: instId }),
    ProgrammeModel.deleteMany({ institutionId: instId }),
    DepartmentModel.deleteMany({ institutionId: instId }),
    AcademicYearModel.deleteMany({ institutionId: instId }),
    PasswordResetTokenModel.deleteMany({ institutionId: instId }),
    SessionModel.deleteMany({ institutionId: instId }),
    MfaFactorModel.deleteMany({ institutionId: instId }),
    AuditLogModel.deleteMany({ institutionId: instId }),
    UserModel.deleteMany({ institutionId: instId })
  ]);
  await InstitutionModel.deleteOne({ _id: instId, isSandbox: true });
  return true;
}

/**
 * Purges expired ephemeral sandboxes (`isSandbox: true && sandboxExpiresAt <= now`).
 * Never affects genuine institutions or permanent DEMO-ACADEMY.
 */
export async function purgeExpiredSandboxes(limit = 20): Promise<number> {
  const expired = await InstitutionModel.find({
    isSandbox: true,
    sandboxExpiresAt: { $lte: new Date() },
    code: /^SBX-/
  })
    .select("_id")
    .limit(limit)
    .lean();

  let count = 0;
  for (const row of expired) {
    if (await deleteSandboxInstitution(row._id)) count++;
  }
  return count;
}

/**
 * Clears ONLY academic records inside an existing sandbox institution while keeping
 * its 6 persona users, sessions, and institution metadata intact.
 */
export async function clearSandboxAcademicRecords(institutionId: Types.ObjectId): Promise<void> {
  const inst = await InstitutionModel.findById(institutionId).lean();
  if (!inst || inst.isSandbox !== true || !inst.code.startsWith("SBX-")) {
    throw new Error("Refusing academic reset on non-sandbox institution.");
  }

  await Promise.all([
    SubmissionModel.deleteMany({ institutionId }),
    AssignmentModel.deleteMany({ institutionId }),
    AssessmentModel.deleteMany({ institutionId }),
    AttendanceSessionModel.deleteMany({ institutionId }),
    TimetableEntryModel.deleteMany({ institutionId }),
    LeaveRequestModel.deleteMany({ institutionId }),
    NoticeModel.deleteMany({ institutionId }),
    HolidayEventModel.deleteMany({ institutionId }),
    InvitationModel.deleteMany({ institutionId }),
    GuardianLinkModel.deleteMany({ institutionId }),
    StudentEnrollmentModel.deleteMany({ institutionId }),
    TeachingAssignmentModel.deleteMany({ institutionId }),
    StudentProfileModel.deleteMany({ institutionId }),
    FacultyProfileModel.deleteMany({ institutionId }),
    SubjectModel.deleteMany({ institutionId }),
    AcademicGroupModel.deleteMany({ institutionId }),
    ProgrammeModel.deleteMany({ institutionId }),
    DepartmentModel.deleteMany({ institutionId }),
    AcademicYearModel.deleteMany({ institutionId }),
    AuditLogModel.deleteMany({ institutionId })
  ]);
  // Also remove background (non-persona) synthetic users only
  const keepEmails = await UserModel.find({
    institutionId,
    $or: [
      { email: inst.sandboxOwnerEmail },
      { email: /@sandbox\.scholia\.example$/ }
    ]
  })
    .select("_id")
    .lean();
  const keepIds = keepEmails.map((u) => u._id);
  await UserModel.deleteMany({ institutionId, _id: { $nin: keepIds } });
}

const SAMPLE_STUDENT_NAMES = [
  "Aarav Joshi", "Diya Patel", "Kabir Nair", "Anika Verma", "Ishaan Kulkarni", "Sneha Iyer",
  "Rohan Desai", "Kavya Sharma", "Dhruv Menon", "Neha Reddy", "Arjun Mehta", "Tanvi Rao",
  "Sahil Gupta", "Pooja Bhat", "Vikram Singh", "Meera Trivedi", "Parth Shah", "Riya Kapoor"
];
const SAMPLE_GUARDIAN_NAMES = [
  "Rajesh Joshi", "Sunita Patel", "Prakash Nair", "Rekha Verma", "Suresh Kulkarni", "Lata Iyer",
  "Manoj Desai", "Geeta Sharma", "Deepak Menon", "Kiran Reddy", "Ashok Mehta", "Poonam Rao"
];

/**
 * Seeds a fast, representative, interconnected synthetic dataset (~60 KB) covering
 * every implemented Scholia module inside an isolated sandbox institution.
 */
export async function populateSandboxAcademicData(opts: {
  institutionId: Types.ObjectId;
  institutionType: InstitutionType;
  workspaceSlug: string;
  adminUserId: Types.ObjectId;
  principalUserId: Types.ObjectId;
  hodUserId: Types.ObjectId;
  teacherUserId: Types.ObjectId;
  studentUserId: Types.ObjectId;
  parentUserId: Types.ObjectId;
}): Promise<void> {
  const {
    institutionId: instId,
    institutionType,
    workspaceSlug,
    adminUserId,
    principalUserId,
    hodUserId,
    teacherUserId,
    studentUserId,
    parentUserId
  } = opts;
  const isCollege = institutionType === "college";
  const bgHash = await hashPassword(randomBytes(24).toString("base64url"));
  const today = new Date().toISOString().slice(0, 10);

  // 1. Two academic years (previous + active)
  const prevYear = await AcademicYearModel.create({
    institutionId: instId, label: "2025-26", startsOn: "2025-06-01", endsOn: "2026-04-30", isCurrent: false, status: "active"
  });
  const currYear = await AcademicYearModel.create({
    institutionId: instId, label: "2026-27", startsOn: "2026-06-01", endsOn: "2027-04-30", isCurrent: true, status: "active"
  });
  await InstitutionModel.updateOne({ _id: instId }, { $set: { activeAcademicYearId: currYear._id } });

  // 2. Two departments/wings + programmes/streams
  const deptA = await DepartmentModel.create({
    institutionId: instId, name: isCollege ? "Computer Science" : "Science Wing", code: isCollege ? "CS" : "SCI", hodUserId, status: "active"
  });
  const deptB = await DepartmentModel.create({
    institutionId: instId, name: isCollege ? "Electronics" : "Humanities Wing", code: isCollege ? "ECE" : "HUM", status: "active"
  });
  const progA = await ProgrammeModel.create({
    institutionId: instId, departmentId: deptA._id, name: isCollege ? "B.Sc. Computer Science" : "Senior Science Stream", code: isCollege ? "BSC-CS" : "SR-SCI", durationTerms: isCollege ? 6 : 2, status: "active"
  });
  const progB = await ProgrammeModel.create({
    institutionId: instId, departmentId: deptB._id, name: isCollege ? "B.Sc. Electronics" : "Humanities Stream", code: isCollege ? "BSC-ECE" : "SR-HUM", durationTerms: isCollege ? 6 : 2, status: "active"
  });

  // 3. Groups / cohorts (active + previous archived)
  const semPrev = await AcademicGroupModel.create({
    institutionId: instId, academicYearId: prevYear._id, kind: isCollege ? "semester" : "standard",
    label: isCollege ? "Semester I (Previous)" : "Grade 9 (Previous)", code: "PREV-1", status: "archived"
  });
  const semCurr = await AcademicGroupModel.create({
    institutionId: instId, academicYearId: currYear._id, kind: isCollege ? "semester" : "standard",
    label: isCollege ? "Semester III" : "Grade 10", code: isCollege ? "SEM-3" : "G10", status: "active"
  });
  const groupA = await AcademicGroupModel.create({
    institutionId: instId, academicYearId: currYear._id, departmentId: deptA._id, programmeId: progA._id,
    parentGroupId: semCurr._id, coordinatorUserId: teacherUserId,
    kind: isCollege ? "batch" : "section",
    label: isCollege ? "CS Semester III · Batch A" : "Grade 10 · Section A",
    code: isCollege ? "CS3-A" : "G10-A", status: "active"
  });
  const groupB = await AcademicGroupModel.create({
    institutionId: instId, academicYearId: currYear._id, departmentId: deptB._id, programmeId: progB._id,
    parentGroupId: semCurr._id, kind: isCollege ? "batch" : "section",
    label: isCollege ? "ECE Semester III · Batch A" : "Grade 10 · Section B",
    code: isCollege ? "EC3-A" : "G10-B", status: "active"
  });
  const prevGroupA = await AcademicGroupModel.create({
    institutionId: instId, academicYearId: prevYear._id, departmentId: deptA._id, programmeId: progA._id,
    parentGroupId: semPrev._id, kind: isCollege ? "batch" : "section",
    label: isCollege ? "CS Semester I (2025-26)" : "Grade 9 · Section A (2025-26)",
    code: "PREV-A", status: "archived"
  });

  // 4. Six subjects
  const subjectDefs = isCollege
    ? [
        [deptA, progA, groupA, "CS-301", "Data Structures", 4],
        [deptA, progA, groupA, "CS-302", "Database Systems", 4],
        [deptA, progA, groupA, "CS-303", "Operating Systems", 3],
        [deptB, progB, groupB, "EC-301", "Digital Circuits", 4],
        [deptB, progB, groupB, "EC-302", "Signals & Systems", 3],
        [deptB, progB, groupB, "EC-303", "Electronics Lab", 2]
      ]
    : [
        [deptA, progA, groupA, "MAT-101", "Mathematics", 1],
        [deptA, progA, groupA, "PHY-101", "Physics", 1],
        [deptA, progA, groupA, "CS-101", "Computer Science", 1],
        [deptB, progB, groupB, "ENG-101", "English Literature", 1],
        [deptB, progB, groupB, "HIS-101", "Modern History", 1],
        [deptB, progB, groupB, "ECO-101", "Economics", 1]
      ];
  const subjects = await SubjectModel.insertMany(
    subjectDefs.map(([d, p, g, code, name, credits]) => ({
      institutionId: instId,
      departmentId: (d as { _id: Types.ObjectId })._id,
      programmeId: (p as { _id: Types.ObjectId })._id,
      groupId: (g as { _id: Types.ObjectId })._id,
      code,
      name,
      credits,
      status: "active"
    }))
  );

  // 5. Four faculty profiles (Priya Desai = #0!) + 6 teaching assignments
  const extraFacUsers = await UserModel.insertMany([
    { institutionId: instId, email: `fac2.${workspaceSlug}@sbx.example`, fullName: "Dr. Vikram Rao", passwordHash: bgHash, roles: ["teacher"], status: "active" },
    { institutionId: instId, email: `fac3.${workspaceSlug}@sbx.example`, fullName: "Neha Kulkarni", passwordHash: bgHash, roles: ["teacher"], status: "active" },
    { institutionId: instId, email: `fac4.${workspaceSlug}@sbx.example`, fullName: "Suresh Nair", passwordHash: bgHash, roles: ["teacher"], status: "inactive" }
  ]);
  const faculty = await FacultyProfileModel.insertMany([
    { institutionId: instId, userId: teacherUserId, fullName: "Priya Desai", employeeCode: "FAC-001", designation: isCollege ? "Assistant Professor" : "Senior Teacher", departmentId: deptA._id, email: "priya.desai@scholia.example", status: "active" },
    { institutionId: instId, userId: extraFacUsers[0]._id, fullName: "Dr. Vikram Rao", employeeCode: "FAC-002", designation: isCollege ? "Associate Professor" : "PGT Science", departmentId: deptA._id, email: extraFacUsers[0].email, status: "active" },
    { institutionId: instId, userId: extraFacUsers[1]._id, fullName: "Neha Kulkarni", employeeCode: "FAC-003", designation: isCollege ? "Lecturer" : "TGT Humanities", departmentId: deptB._id, email: extraFacUsers[1].email, status: "active" },
    { institutionId: instId, userId: extraFacUsers[2]._id, fullName: "Suresh Nair", employeeCode: "FAC-004", designation: "Former Lecturer", departmentId: deptB._id, email: extraFacUsers[2].email, status: "archived" }
  ]);
  await TeachingAssignmentModel.insertMany(
    subjects.map((subj, idx) => {
      const fac = idx < 2 ? faculty[0] : idx === 2 ? faculty[1] : faculty[2];
      return {
        institutionId: instId,
        facultyId: fac._id,
        teacherUserId: fac.userId,
        subjectId: subj._id,
        groupId: idx < 3 ? groupA._id : groupB._id,
        academicYearId: currYear._id,
        status: "active"
      };
    })
  );

  // 6. 18 Students (Aarav Joshi = #0 in Group A!) + enrollments across 2 years
  const extraStuUsers = await UserModel.insertMany(
    SAMPLE_STUDENT_NAMES.slice(1).map((name, idx) => ({
      institutionId: instId,
      email: `stu${idx + 2}.${workspaceSlug}@sbx.example`,
      fullName: name,
      passwordHash: bgHash,
      roles: ["student"],
      status: idx === 16 ? "inactive" : "active"
    }))
  );
  const students = await StudentProfileModel.insertMany(
    SAMPLE_STUDENT_NAMES.map((name, idx) => {
      const inA = idx < 12;
      const isPrimary = idx === 0;
      const uId = isPrimary ? studentUserId : extraStuUsers[idx - 1]._id;
      const isAdult = idx === 10 || idx === 11;
      const isArchived = idx === 17;
      return {
        institutionId: instId,
        userId: uId,
        fullName: name,
        rollNo: `SBX-${String(idx + 1).padStart(3, "0")}`,
        classLabel: inA ? groupA.label : groupB.label,
        departmentId: inA ? deptA._id : deptB._id,
        programmeId: inA ? progA._id : progB._id,
        currentGroupId: inA ? groupA._id : groupB._id,
        email: isPrimary ? "aarav.joshi@scholia.example" : extraStuUsers[idx - 1].email,
        dob: isAdult ? "2005-05-10" : "2009-09-14",
        isAdult,
        status: isArchived ? "archived" : "active"
      };
    })
  );
  await StudentEnrollmentModel.insertMany(
    students.flatMap((stu, idx) => [
      { institutionId: instId, studentId: stu._id, academicYearId: prevYear._id, groupId: prevGroupA._id, rollNoInYear: `PRV-${String(idx + 1).padStart(3, "0")}`, status: "promoted" },
      { institutionId: instId, studentId: stu._id, academicYearId: currYear._id, groupId: idx < 12 ? groupA._id : groupB._id, rollNoInYear: stu.rollNo, status: stu.status === "archived" ? "archived" : "active" }
    ])
  );

  // 7. 12 Guardians (Rajesh Joshi = #0 linked to Aarav Joshi!)
  const extraGuardUsers = await UserModel.insertMany(
    SAMPLE_GUARDIAN_NAMES.slice(1).map((name, idx) => ({
      institutionId: instId,
      email: `gua${idx + 2}.${workspaceSlug}@sbx.example`,
      fullName: name,
      passwordHash: bgHash,
      roles: ["parent"],
      status: "active"
    }))
  );
  await GuardianLinkModel.insertMany(
    SAMPLE_GUARDIAN_NAMES.map((_n, idx) => {
      const stu = students[idx];
      const uId = idx === 0 ? parentUserId : extraGuardUsers[idx - 1]._id;
      const consentStatus = stu.isAdult ? (idx === 10 ? "pending" : "revoked") : "not_required";
      return {
        institutionId: instId,
        guardianUserId: uId,
        studentId: stu._id,
        relationship: idx % 2 === 0 ? "father" : "mother",
        consentStatus,
        status: idx === 9 ? "revoked" : "active",
        verifiedByUserId: adminUserId,
        ...(idx === 9 ? { revokedAt: new Date() } : {})
      };
    })
  );

  // 8. 24 conflict-free timetable slots (incl. 1 cancelled)
  const slots: Array<[number, number, "class" | "lab" | "break"]> = [
    [540, 600, "class"], [600, 660, "class"], [660, 675, "break"], [675, 735, "class"]
  ];
  const ttDocs = [];
  for (let day = 1; day <= 3; day++) {
    for (let s = 0; s < slots.length; s++) {
      const [startMinutes, endMinutes, slotType] = slots[s];
      ttDocs.push(
        { institutionId: instId, academicYearId: currYear._id, groupId: groupA._id, subjectId: subjects[s % 3]._id, facultyId: faculty[s % 2]._id, teacherUserId: faculty[s % 2].userId, dayOfWeek: day, startMinutes, endMinutes, room: slotType === "break" ? "BREAK-A" : `A-10${s + 1}`, slotType, effectiveFrom: "2026-06-01", effectiveTo: "2027-04-30", status: day === 3 && s === 3 ? "cancelled" : "active" },
        { institutionId: instId, academicYearId: currYear._id, groupId: groupB._id, subjectId: subjects[3 + (s % 3)]._id, facultyId: faculty[2]._id, teacherUserId: faculty[2].userId, dayOfWeek: day, startMinutes, endMinutes, room: slotType === "break" ? "BREAK-B" : `B-20${s + 1}`, slotType, effectiveFrom: "2026-06-01", effectiveTo: "2027-04-30", status: "active" }
      );
    }
  }
  await TimetableEntryModel.insertMany(ttDocs);

  // 9. 16 Attendance Sessions (~240 entries, incl. <75% students)
  const groupAStudents = students.slice(0, 12);
  const groupBStudents = students.slice(12, 18);
  const attDocs = [];
  for (let off = 0; off < 10; off++) {
    attDocs.push({
      institutionId: instId, academicYearId: currYear._id, groupId: groupA._id, subjectId: subjects[off % 2]._id,
      recordedByUserId: teacherUserId, date: addDaysIso(today, -(off + 1)), periodLabel: `Period ${(off % 3) + 1}`,
      status: off === 0 ? "draft" : off === 9 ? "cancelled" : off < 4 ? "submitted" : "locked",
      entries: groupAStudents.map((stu, i) => ({
        studentId: stu._id,
        status: i >= 10 ? (off % 2 === 0 ? "absent" : "present") : (off + i) % 9 === 0 ? "late" : (off + i) % 11 === 0 ? "excused" : "present"
      }))
    });
  }
  for (let off = 0; off < 6; off++) {
    attDocs.push({
      institutionId: instId, academicYearId: currYear._id, groupId: groupB._id, subjectId: subjects[3 + (off % 2)]._id,
      recordedByUserId: faculty[2].userId ?? teacherUserId, date: addDaysIso(today, -(off + 1)), periodLabel: `Period ${(off % 2) + 1}`,
      status: off === 0 ? "draft" : "submitted",
      entries: groupBStudents.map((stu, i) => ({
        studentId: stu._id,
        status: i === 5 ? "absent" : "present"
      }))
    });
  }
  await AttendanceSessionModel.insertMany(attDocs);

  // 10. 8 Assessments (published/approved/submitted/returned/draft)
  const assessSpecs: Array<[string, "internal" | "term" | "practical" | "semester", "published" | "approved" | "submitted" | "returned" | "draft", number, number]> = [
    [`${subjects[0].name} — Internal 1`, "internal", "published", 0, 30],
    [`${subjects[1].name} — Term Exam`, "term", "published", 1, 100],
    [`${subjects[0].name} — Practical Lab`, "practical", "published", 0, 50],
    [`${subjects[2].name} — Internal 2`, "internal", "approved", 2, 30],
    [`${subjects[0].name} — Mid-Term`, "term", "submitted", 0, 100],
    [`${subjects[1].name} — Quiz Draft`, "internal", "returned", 1, 20],
    [`${subjects[0].name} — Unit Draft`, "internal", "draft", 0, 25],
    [`${subjects[3].name} — Term Exam`, "term", "published", 3, 100]
  ];
  await AssessmentModel.insertMany(
    assessSpecs.map(([title, assessmentType, status, sIdx, maxMarks], idx) => {
      const cohort = sIdx < 3 ? groupAStudents : groupBStudents;
      return {
        institutionId: instId, academicYearId: currYear._id, groupId: sIdx < 3 ? groupA._id : groupB._id,
        subjectId: subjects[sIdx]._id, createdByUserId: sIdx < 2 ? teacherUserId : faculty[2].userId ?? teacherUserId,
        title, assessmentType, date: addDaysIso(today, -(30 - idx * 3)), maxMarks, passingMarks: Math.round(maxMarks * 0.4), status,
        marks: cohort.map((stu, i) => ({
          studentId: stu._id,
          attendanceState: i === 7 && idx === 0 ? "absent" : "present",
          ...(i === 7 && idx === 0 ? { remark: "Excused medical leave" } : { marksObtained: Math.min(maxMarks, Math.round(maxMarks * (i < 4 ? 0.88 : i < 9 ? 0.68 : 0.42))) })
        })),
        ...(status === "returned" ? { reviewComment: "Verify absent remarks before resubmitting.", reviewedByUserId: hodUserId } : {}),
        ...(status === "approved" || status === "published" ? { reviewedByUserId: hodUserId } : {}),
        ...(status === "published" ? { publishedAt: new Date() } : {})
      };
    })
  );

  // 11. 6 Assignments + Submissions
  const createdAssignments = await AssignmentModel.insertMany([
    { institutionId: instId, groupId: groupA._id, subjectId: subjects[0]._id, createdByUserId: teacherUserId, title: `${subjects[0].code} Lab Report 1`, instructions: "Summarize key takeaways and include an optional reference link.", dueDate: addDaysIso(today, 5), maxMarks: 20, status: "published" },
    { institutionId: instId, groupId: groupA._id, subjectId: subjects[1]._id, createdByUserId: teacherUserId, title: `${subjects[1].code} Case Study`, instructions: "Submit schema normalization notes.", dueDate: addDaysIso(today, 10), maxMarks: 25, status: "published" },
    { institutionId: instId, groupId: groupA._id, subjectId: subjects[0]._id, createdByUserId: teacherUserId, title: `${subjects[0].code} Revision Sheet`, instructions: "Completed practice exercises.", dueDate: addDaysIso(today, -4), maxMarks: 15, status: "published" },
    { institutionId: instId, groupId: groupA._id, subjectId: subjects[2]._id, createdByUserId: faculty[1].userId ?? teacherUserId, title: `${subjects[2].code} Draft Brief`, instructions: "Draft assignment awaiting release.", dueDate: addDaysIso(today, 14), maxMarks: 20, status: "draft" },
    { institutionId: instId, groupId: groupA._id, subjectId: subjects[0]._id, createdByUserId: teacherUserId, title: `${subjects[0].code} Closed Review`, instructions: "Closed assessment archive.", dueDate: addDaysIso(today, -12), maxMarks: 20, status: "closed" },
    { institutionId: instId, groupId: groupB._id, subjectId: subjects[3]._id, createdByUserId: faculty[2].userId ?? teacherUserId, title: `${subjects[3].code} Problem Set`, instructions: "Submit worked solutions.", dueDate: addDaysIso(today, 7), maxMarks: 20, status: "published" }
  ]);
  await SubmissionModel.insertMany([
    { institutionId: instId, assignmentId: createdAssignments[2]._id, studentId: students[0]._id, submittedByUserId: studentUserId, content: "Completed revision sheet covering units 1 and 2.", externalUrl: "https://example.edu/sandbox/aarav-sheet", status: "reviewed", marksAwarded: 14, feedback: "Clear and concise.", reviewedByUserId: teacherUserId },
    { institutionId: instId, assignmentId: createdAssignments[0]._id, studentId: students[1]._id, submittedByUserId: extraStuUsers[0]._id, content: "Lab observations and complexity summary.", status: "submitted" },
    { institutionId: instId, assignmentId: createdAssignments[4]._id, studentId: students[0]._id, submittedByUserId: studentUserId, content: "Initial write-up submitted before deadline.", status: "resubmission_requested", feedback: "Please add test cases.", reviewedByUserId: teacherUserId }
  ]);

  // 12. 6 Leave Requests
  await LeaveRequestModel.insertMany([
    { institutionId: instId, studentId: students[0]._id, requestedByUserId: studentUserId, startDate: addDaysIso(today, 4), endDate: addDaysIso(today, 5), reason: "Family ceremony out of station.", status: "pending" },
    { institutionId: instId, studentId: students[1]._id, requestedByUserId: extraStuUsers[0]._id, startDate: addDaysIso(today, 6), endDate: addDaysIso(today, 6), reason: "Inter-college debate event.", status: "pending" },
    { institutionId: instId, studentId: students[0]._id, requestedByUserId: studentUserId, startDate: addDaysIso(today, -10), endDate: addDaysIso(today, -9), reason: "Medical appointment.", status: "approved", reviewerUserId: hodUserId, reviewerComment: "Approved." },
    { institutionId: instId, studentId: students[2]._id, requestedByUserId: extraStuUsers[1]._id, startDate: addDaysIso(today, -8), endDate: addDaysIso(today, -7), reason: "Travel delay.", status: "approved", reviewerUserId: hodUserId, reviewerComment: "Noted." },
    { institutionId: instId, studentId: students[3]._id, requestedByUserId: extraStuUsers[2]._id, startDate: addDaysIso(today, -5), endDate: addDaysIso(today, -4), reason: "Personal trip.", status: "rejected", reviewerUserId: hodUserId, reviewerComment: "Overlaps practical review." },
    { institutionId: instId, studentId: students[4]._id, requestedByUserId: extraStuUsers[3]._id, startDate: addDaysIso(today, 2), endDate: addDaysIso(today, 2), reason: "Withdrawn request.", status: "cancelled" }
  ]);

  // 13. 6 Notices (incl. pinned synthetic banner notice)
  await NoticeModel.insertMany([
    { institutionId: instId, authorUserId: adminUserId, title: "Notice: Sample Sandbox Workspace (Synthetic Data)", body: "This isolated workspace contains fictional demonstration records only. Changes here never affect other visitors or real institutions. Switch between all six roles anytime from the workspace bar.", audienceType: "institution", priority: "important", pinned: true, expiresAt: addDaysIso(today, 30), status: "published", readByUserIds: [] },
    { institutionId: instId, authorUserId: principalUserId, title: "Mid-Term Review Schedule Published", body: "Check your timetable and upcoming assessment window inside Scholia.", audienceType: "institution", priority: "normal", pinned: false, expiresAt: addDaysIso(today, 30), status: "published", readByUserIds: [principalUserId] },
    { institutionId: instId, authorUserId: hodUserId, title: `${deptA.name} Lab Safety Guidelines`, body: "Submit attendance and lab logs before Friday.", audienceType: "department", audienceId: deptA._id, priority: "normal", pinned: false, expiresAt: addDaysIso(today, 30), status: "published", readByUserIds: [] },
    { institutionId: instId, authorUserId: teacherUserId, title: `${groupA.label}: Submission Reminder`, body: "Please upload your lab report link before the deadline.", audienceType: "group", audienceId: groupA._id, priority: "important", pinned: false, expiresAt: addDaysIso(today, 14), status: "published", readByUserIds: [] },
    { institutionId: instId, authorUserId: principalUserId, title: "Draft Principal Memo", body: "Unpublished draft circular visible only to leadership.", audienceType: "institution", priority: "normal", pinned: false, status: "draft", readByUserIds: [] },
    { institutionId: instId, authorUserId: principalUserId, title: "Archived Orientation Circular", body: "Historical notice from term start.", audienceType: "institution", priority: "normal", pinned: false, status: "archived", archivedAt: new Date(), readByUserIds: [] }
  ]);

  // 14. 6 Calendar Events + 2 Invitations + 6 Audit Logs
  await HolidayEventModel.insertMany([
    { institutionId: instId, title: "Orientation Assembly", date: addDaysIso(today, -12), kind: "event", description: "Term welcome session." },
    { institutionId: instId, title: "National Holiday", date: addDaysIso(today, 5), kind: "holiday", description: "Campus closed." },
    { institutionId: instId, title: "Annual Academic Symposium", date: addDaysIso(today, 11), kind: "event", description: "Student showcase." },
    { institutionId: instId, title: "Internal Assessment Window", date: addDaysIso(today, 16), kind: "exam_window", description: "Scheduled evaluations." },
    { institutionId: instId, title: "Parent-Teacher Review", date: addDaysIso(today, 24), kind: "event", description: "Family feedback meetings." },
    { institutionId: instId, title: "Result Publication Day", date: addDaysIso(today, 35), kind: "exam_window", description: "Approved marks released." }
  ]);

  await InvitationModel.insertMany([
    { institutionId: instId, createdByUserId: adminUserId, email: `invite1.${workspaceSlug}@sbx.example`, fullName: "Nisha Verma", roles: ["teacher"], tokenHash: sha256(randomBytes(32).toString("hex")), expiresAt: new Date(Date.now() + 7 * 86400_000) },
    { institutionId: instId, createdByUserId: adminUserId, email: `invite2.${workspaceSlug}@sbx.example`, fullName: "Karan Joshi", roles: ["student"], tokenHash: sha256(randomBytes(32).toString("hex")), expiresAt: new Date(Date.now() + 7 * 86400_000), acceptedAt: new Date() }
  ]);

  await AuditLogModel.insertMany([
    { institutionId: instId, actorUserId: adminUserId, actorRoles: ["administrator"], action: "sandbox.workspace_created", resourceType: "Institution", resourceId: String(instId), outcome: "success", metadata: { synthetic: true } },
    { institutionId: instId, actorUserId: principalUserId, actorRoles: ["principal"], action: "notice.published", resourceType: "Notice", outcome: "success" },
    { institutionId: instId, actorUserId: hodUserId, actorRoles: ["hod"], action: "assessment.published", resourceType: "Assessment", outcome: "success" },
    { institutionId: instId, actorUserId: teacherUserId, actorRoles: ["teacher"], action: "attendance.session.locked", resourceType: "AttendanceSession", outcome: "success" },
    { institutionId: instId, actorUserId: hodUserId, actorRoles: ["hod"], action: "leave.approved", resourceType: "LeaveRequest", outcome: "success" },
    { institutionId: instId, actorUserId: adminUserId, actorRoles: ["administrator"], action: "guardian.link.verified", resourceType: "GuardianLink", outcome: "success" }
  ]);

  // Suppress unused import helper check
  void makeInternalEmail;
}

export function buildPersonaInternalEmail(personaSlug: string, workspaceSlug: string): string {
  return makeInternalEmail(personaSlug, workspaceSlug);
}
