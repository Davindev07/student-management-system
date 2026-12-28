import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { CSRF_HEADER_NAME } from "../src/config/rbac.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../src/modules/core/models.js";
import { AttendanceSessionModel, MfaFactorModel } from "../src/modules/operations/models.js";
import { computeAttendanceSummary } from "../src/modules/operations/attendance.routes.js";
import { hashPassword, needsPasswordRehash } from "../src/utilities/crypto.js";
import { computeTotpCode } from "../src/utilities/totp.js";

const TEST_DB_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27099/scholia_phase3_test";
if (!TEST_DB_URI.startsWith("mongodb://127.0.0.1:") && !TEST_DB_URI.startsWith("mongodb://localhost:")) {
  throw new Error("Safety stop: integration tests may only connect to loopback MongoDB.");
}

const dummyRepo = {
  findAll: async () => [],
  findById: async () => null,
  create: async () => { throw new Error("Unused"); },
  updateById: async () => null,
  deleteById: async () => false
};

async function loginAs(app: ReturnType<typeof createApp>, email: string, password: string, mfaCode?: string) {
  const res = await request(app).post("/api/v1/auth/login").send({ email, password, ...(mfaCode ? { mfaCode } : {}) });
  return {
    status: res.status,
    cookies: (res.headers["set-cookie"] as unknown as string[]) || [],
    csrfToken: res.body.csrfToken as string,
    body: res.body
  };
}

describe("Phase 3 Academic Operations, MFA & OWASP Security (isolated local MongoDB)", () => {
  const app = createApp({
    studentRepository: dummyRepo,
    allowedOrigin: "http://localhost:5173",
    enableRateLimit: false,
    enableLegacyRoutes: false
  });

  const pw = "StrongPass!2026";
  let yearId: string;
  let groupAId: string;
  let groupBId: string;
  let subjAId: string;
  let facultyId: string;
  let student1Id: string;
  let student2Id: string;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all([
      AttendanceSessionModel.syncIndexes(),
      MfaFactorModel.syncIndexes()
    ]);

    const strongHash = await hashPassword(pw);
    // Simulate legacy Phase 2 weaker hash (N=16384) to verify transparent upgrade on login
    const legacySalt = crypto.randomBytes(16).toString("hex");
    const legacyDerived = crypto.scryptSync(pw, legacySalt, 64, { N: 16384, r: 8, p: 1 });
    const legacyHash = `scrypt$16384$8$1$${legacySalt}$${legacyDerived.toString("hex")}`;

    const inst = await InstitutionModel.create({
      name: "Scholia Test Academy",
      code: "STA-P3",
      type: "college",
      requireAdultGuardianConsent: true
    });
    const year = await AcademicYearModel.create({
      institutionId: inst._id,
      label: "2026-2027",
      startsOn: "2026-06-01",
      endsOn: "2027-04-30",
      isCurrent: true
    });
    yearId = String(year._id);

    const dept = await DepartmentModel.create({ institutionId: inst._id, name: "CS", code: "CS" });
    const [gA, gB] = await Promise.all([
      AcademicGroupModel.create({ institutionId: inst._id, academicYearId: year._id, departmentId: dept._id, kind: "batch", label: "CS Batch A", code: "CS-A" }),
      AcademicGroupModel.create({ institutionId: inst._id, academicYearId: year._id, departmentId: dept._id, kind: "batch", label: "CS Batch B", code: "CS-B" })
    ]);
    groupAId = String(gA._id);
    groupBId = String(gB._id);

    const subjA = await SubjectModel.create({ institutionId: inst._id, departmentId: dept._id, groupId: gA._id, name: "Algorithms", code: "CS401", credits: 4 });
    subjAId = String(subjA._id);

    const [adminU, hodU, teacherU, studentU, parentU] = await Promise.all([
      UserModel.create({ institutionId: inst._id, email: "admin@p3.local", fullName: "Admin", passwordHash: legacyHash, roles: ["administrator"] }),
      UserModel.create({ institutionId: inst._id, email: "hod@p3.local", fullName: "HOD", passwordHash: strongHash, roles: ["hod"] }),
      UserModel.create({ institutionId: inst._id, email: "teacher@p3.local", fullName: "Teacher", passwordHash: strongHash, roles: ["teacher"] }),
      UserModel.create({ institutionId: inst._id, email: "student@p3.local", fullName: "Student One", passwordHash: strongHash, roles: ["student"] }),
      UserModel.create({ institutionId: inst._id, email: "parent@p3.local", fullName: "Parent One", passwordHash: strongHash, roles: ["parent"] })
    ]);

    await DepartmentModel.updateOne({ _id: dept._id }, { $set: { hodUserId: hodU._id } });

    const fac = await FacultyProfileModel.create({
      institutionId: inst._id,
      userId: teacherU._id,
      fullName: "Teacher",
      employeeCode: "F-01",
      designation: "Lecturer",
      departmentId: dept._id
    });
    facultyId = String(fac._id);

    await TeachingAssignmentModel.create({
      institutionId: inst._id,
      facultyId: fac._id,
      teacherUserId: teacherU._id,
      subjectId: subjA._id,
      groupId: gA._id,
      academicYearId: year._id
    });

    const [s1, s2] = await Promise.all([
      StudentProfileModel.create({ institutionId: inst._id, userId: studentU._id, fullName: "Aarav One", rollNo: "CS-01", classLabel: gA.label, departmentId: dept._id, currentGroupId: gA._id, isAdult: false }),
      StudentProfileModel.create({ institutionId: inst._id, fullName: "Secret Peer", rollNo: "CB-99", classLabel: gB.label, departmentId: dept._id, currentGroupId: gB._id, isAdult: false })
    ]);
    student1Id = String(s1._id);
    student2Id = String(s2._id);

    await GuardianLinkModel.create({
      institutionId: inst._id,
      guardianUserId: parentU._id,
      studentId: s1._id,
      relationship: "father",
      consentStatus: "not_required",
      status: "active",
      verifiedByUserId: adminU._id
    });
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("transparently upgrades legacy N=16384 scrypt hash to OWASP N=65536, r=8, p=2 on login", async () => {
    const before = await UserModel.findOne({ email: "admin@p3.local" }).select("+passwordHash").lean();
    expect(needsPasswordRehash(before!.passwordHash)).toBe(true);

    const login = await loginAs(app, "admin@p3.local", pw);
    expect(login.status).toBe(200);

    const after = await UserModel.findOne({ email: "admin@p3.local" }).select("+passwordHash").lean();
    expect(needsPasswordRehash(after!.passwordHash)).toBe(false);
    expect(after!.passwordHash.startsWith("scrypt$65536$8$2$")).toBe(true);
  });

  it("enforces TOTP MFA enrollment, login challenge, and single-use recovery codes", async () => {
    const admin = await loginAs(app, "admin@p3.local", pw);
    const setup = await request(app).post("/api/v1/auth/mfa/setup").set("Cookie", admin.cookies).set(CSRF_HEADER_NAME, admin.csrfToken);
    expect(setup.status).toBe(200);
    const secret = setup.body.secret as string;

    const code = computeTotpCode(secret);
    const confirm = await request(app)
      .post("/api/v1/auth/mfa/confirm")
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken)
      .send({ code });
    expect(confirm.status).toBe(200);
    expect(confirm.body.recoveryCodes).toHaveLength(8);
    const recoveryCode = confirm.body.recoveryCodes[0] as string;

    // Missing MFA code fails 401 MFA_REQUIRED
    const blocked = await loginAs(app, "admin@p3.local", pw);
    expect(blocked.status).toBe(401);
    expect(blocked.body.error.code).toBe("MFA_REQUIRED");

    // Wrong code fails 401 MFA_INVALID
    const wrong = await loginAs(app, "admin@p3.local", pw, "000000");
    expect(wrong.status).toBe(401);

    // Valid recovery code succeeds ONCE then fails replay
    const okRecovery = await loginAs(app, "admin@p3.local", pw, recoveryCode);
    expect(okRecovery.status).toBe(200);
    const replayRecovery = await loginAs(app, "admin@p3.local", pw, recoveryCode);
    expect(replayRecovery.status).toBe(401);

    // Disable MFA cleanly with password verification
    const disable = await request(app)
      .post("/api/v1/auth/mfa/disable")
      .set("Cookie", okRecovery.cookies)
      .set(CSRF_HEADER_NAME, okRecovery.csrfToken)
      .send({ currentPassword: pw });
    expect(disable.status).toBe(200);
  });

  it("handles attendance lifecycle, duplicate prevention, unauthorized denial, and percentage rules", async () => {
    const teacher = await loginAs(app, "teacher@p3.local", pw);

    // Teacher denied unassigned Group B
    const unauth = await request(app)
      .post("/api/v1/attendance")
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupBId,
        date: "2026-12-20",
        periodLabel: "Lecture 1",
        entries: [{ studentId: student2Id, status: "present" }]
      });
    expect(unauth.status).toBe(403);

    // Teacher records valid attendance for Group A
    const created = await request(app)
      .post("/api/v1/attendance")
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupAId,
        subjectId: subjAId,
        date: "2026-12-20",
        periodLabel: "Lecture 1",
        status: "submitted",
        entries: [{ studentId: student1Id, status: "present" }]
      });
    expect(created.status).toBe(201);

    // Duplicate session rejected 409
    const dup = await request(app)
      .post("/api/v1/attendance")
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupAId,
        subjectId: subjAId,
        date: "2026-12-20",
        periodLabel: "Lecture 1",
        status: "submitted",
        entries: [{ studentId: student1Id, status: "absent" }]
      });
    expect(dup.status).toBe(409);

    // Pure calculation verifies cancelled & excused are excluded from denominator
    const pct = computeAttendanceSummary(
      [
        { status: "submitted", entries: [{ studentId: student1Id, status: "present" }] },
        { status: "submitted", entries: [{ studentId: student1Id, status: "late" }] },
        { status: "submitted", entries: [{ studentId: student1Id, status: "absent" }] },
        { status: "submitted", entries: [{ studentId: student1Id, status: "excused" }] },
        { status: "cancelled", entries: [{ studentId: student1Id, status: "absent" }] }
      ],
      student1Id
    );
    expect(pct.percentage).toBe(66.7);
    expect(pct.totalCounted).toBe(3);
  });

  it("detects timetable conflicts for overlapping faculty, group, and room slots", async () => {
    const admin = await loginAs(app, "admin@p3.local", pw);
    const first = await request(app)
      .post("/api/v1/timetable")
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupAId,
        subjectId: subjAId,
        facultyId,
        dayOfWeek: 1,
        startMinutes: 540,
        endMinutes: 600,
        room: "Lab-204",
        effectiveFrom: "2026-06-01"
      });
    expect(first.status).toBe(201);

    const conflict = await request(app)
      .post("/api/v1/timetable")
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupBId,
        subjectId: subjAId,
        facultyId,
        dayOfWeek: 1,
        startMinutes: 570,
        endMinutes: 630,
        room: "Lab-301",
        effectiveFrom: "2026-06-01"
      });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("TIMETABLE_CONFLICT");
  });

  it("enforces marks approval workflow and hides unpublished results from student and parent", async () => {
    const teacher = await loginAs(app, "teacher@p3.local", pw);
    const hod = await loginAs(app, "hod@p3.local", pw);
    const student = await loginAs(app, "student@p3.local", pw);
    const parent = await loginAs(app, "parent@p3.local", pw);

    const asm = await request(app)
      .post("/api/v1/assessments")
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({
        academicYearId: yearId,
        groupId: groupAId,
        subjectId: subjAId,
        title: "Internal Test 1",
        assessmentType: "internal",
        date: "2026-12-22",
        maxMarks: 50,
        passingMarks: 20
      });
    expect(asm.status).toBe(201);
    const id = asm.body._id as string;

    // Reject marks exceeding maxMarks
    const over = await request(app)
      .put(`/api/v1/assessments/${id}/marks`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ marks: [{ studentId: student1Id, marksObtained: 55, attendanceState: "present" }] });
    expect(over.status).toBe(400);

    // Save draft marks & submit
    const saved = await request(app)
      .put(`/api/v1/assessments/${id}/marks`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ marks: [{ studentId: student1Id, marksObtained: 44, attendanceState: "present" }] });
    expect(saved.status).toBe(200);

    const submitted = await request(app)
      .post(`/api/v1/assessments/${id}/transition`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ action: "submit" });
    expect(submitted.status).toBe(200);

    // Student & Parent CANNOT see submitted/unapproved results
    expect((await request(app).get("/api/v1/assessments").set("Cookie", student.cookies)).body.data).toHaveLength(0);
    expect((await request(app).get("/api/v1/assessments").set("Cookie", parent.cookies)).body.data).toHaveLength(0);

    // Teacher CANNOT approve own marks
    const selfApprove = await request(app)
      .post(`/api/v1/assessments/${id}/transition`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ action: "approve" });
    expect(selfApprove.status).toBe(403);

    // HOD approves -> still hidden until published
    expect(
      (
        await request(app)
          .post(`/api/v1/assessments/${id}/transition`)
          .set("Cookie", hod.cookies)
          .set(CSRF_HEADER_NAME, hod.csrfToken)
          .send({ action: "approve" })
      ).status
    ).toBe(200);
    expect((await request(app).get("/api/v1/assessments").set("Cookie", student.cookies)).body.data).toHaveLength(0);

    // HOD publishes -> visible to Student & Parent
    expect(
      (
        await request(app)
          .post(`/api/v1/assessments/${id}/transition`)
          .set("Cookie", hod.cookies)
          .set(CSRF_HEADER_NAME, hod.csrfToken)
          .send({ action: "publish" })
      ).status
    ).toBe(200);
    const sView = await request(app).get("/api/v1/assessments").set("Cookie", student.cookies);
    expect(sView.body.data).toHaveLength(1);
    expect(sView.body.data[0].marks[0].marksObtained).toBe(44);
  });

  it("handles assignments, leave workflow, scoped notices, ICS calendar, search isolation, and student workspace", async () => {
    const teacher = await loginAs(app, "teacher@p3.local", pw);
    const student = await loginAs(app, "student@p3.local", pw);
    const parent = await loginAs(app, "parent@p3.local", pw);

    // Assignment create -> student submit -> teacher review
    const asn = await request(app)
      .post("/api/v1/assignments")
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ groupId: groupAId, subjectId: subjAId, title: "Graph Traversal Set", instructions: "Solve problems 1-5.", dueDate: "2027-01-10", maxMarks: 20 });
    expect(asn.status).toBe(201);

    const sub = await request(app)
      .post(`/api/v1/assignments/${asn.body._id}/submit`)
      .set("Cookie", student.cookies)
      .set(CSRF_HEADER_NAME, student.csrfToken)
      .send({ content: "Completed BFS and DFS proofs." });
    expect(sub.status).toBe(201);

    const rev = await request(app)
      .patch(`/api/v1/assignments/submissions/${sub.body._id}/review`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ status: "reviewed", marksAwarded: 19, feedback: "Clear proof structure." });
    expect(rev.status).toBe(200);

    // Leave request -> teacher approve
    const lv = await request(app)
      .post("/api/v1/leaves")
      .set("Cookie", parent.cookies)
      .set(CSRF_HEADER_NAME, parent.csrfToken)
      .send({ studentId: student1Id, startDate: "2026-12-28", endDate: "2026-12-29", reason: "Family medical appointment." });
    expect(lv.status).toBe(201);

    const approveLv = await request(app)
      .post(`/api/v1/leaves/${lv.body._id}/decision`)
      .set("Cookie", teacher.cookies)
      .set(CSRF_HEADER_NAME, teacher.csrfToken)
      .send({ action: "approve", comment: "Noted for register." });
    expect(approveLv.status).toBe(200);

    // Teacher denied institution-wide notice; allowed group-scoped notice
    expect(
      (
        await request(app)
          .post("/api/v1/notices")
          .set("Cookie", teacher.cookies)
          .set(CSRF_HEADER_NAME, teacher.csrfToken)
          .send({ title: "Campus Closed", body: "Not allowed.", audienceType: "institution" })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/notices")
          .set("Cookie", teacher.cookies)
          .set(CSRF_HEADER_NAME, teacher.csrfToken)
          .send({ title: "Bring Lab Manual", body: "Required Thursday.", audienceType: "group", audienceId: groupAId })
      ).status
    ).toBe(201);

    // Global search NEVER leaks unauthorized student from Group B
    const search = await request(app).get("/api/v1/search?q=Secret").set("Cookie", student.cookies);
    expect(search.status).toBe(200);
    expect(search.body.students).toHaveLength(0);

    // ICS calendar export works
    const ics = await request(app).get("/api/v1/calendar/export.ics").set("Cookie", student.cookies);
    expect(ics.status).toBe(200);
    expect(ics.text).toContain("BEGIN:VCALENDAR");
    expect(ics.text).toContain("Graph Traversal Set");

    // Permission-aware Student Workspace
    const ws = await request(app).get(`/api/v1/students/${student1Id}/workspace`).set("Cookie", parent.cookies);
    expect(ws.status).toBe(200);
    expect(ws.body.attendance.summary.percentage).toBe(100);
    expect(ws.body.assessments).toHaveLength(1);
    expect(ws.body.leaves).toHaveLength(1);
  });
});
