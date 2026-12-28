import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  AuditLogModel,
  DepartmentModel,
  GuardianLinkModel,
  InstitutionModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../src/modules/core/models.js";
import {
  AssessmentModel,
  AttendanceSessionModel,
  MfaFactorModel,
  NoticeModel
} from "../src/modules/operations/models.js";
import { neutralizeCsvCell } from "../src/modules/analytics/analytics.routes.js";
import {
  SCRYPT_N,
  SCRYPT_P,
  hashPassword,
  isEncryptedSecret,
  needsPasswordRehash
} from "../src/utilities/crypto.js";
import { computeTotpCode } from "../src/utilities/totp.js";

const TEST_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27099/scholia_phase4_test";
const dummyRepo = {
  findAll: async () => [],
  findById: async () => null,
  create: async () => { throw new Error("Unused"); },
  updateById: async () => null,
  deleteById: async () => false
};
const app = createApp({
  studentRepository: dummyRepo,
  allowedOrigin: "http://localhost:5173",
  enableRateLimit: false
});

function extractCookies(res: request.Response): { cookie: string; csrf: string } {
  const raw = res.headers["set-cookie"] as unknown as string[] | undefined;
  const list = raw ?? [];
  const cookie = list.map((c) => c.split(";")[0]).join("; ");
  const csrfMatch = cookie.match(/scholia_csrf=([^;]+)/);
  return { cookie, csrf: csrfMatch ? decodeURIComponent(csrfMatch[1]) : "" };
}

describe("Phase 4 Security Hardening, Analytics, Reports & Gap Fixes (isolated local MongoDB)", () => {
  let instId = "";
  let yearId = "";
  let deptBId = "";
  let groupAId = "";
  let groupBId = "";
  let subjectAId = "";
  let studentAId = "";
  let studentBId = "";
  let studentOtherDeptId = "";
  let adminCookie = "";
  let adminCsrf = "";
  let hodACookie = "";
  let hodACsrf = "";
  let teacherCookie = "";
  let teacherCsrf = "";
  let studentACookie = "";
  let studentACsrf = "";
  let parentCookie = "";
  let principalCookie = "";

  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.dropDatabase();

    const inst = await InstitutionModel.create({
      name: "Scholia Phase 4 Test Academy",
      code: "P4TEST",
      type: "college",
      requireAdultGuardianConsent: true
    });
    instId = String(inst._id);

    const year = await AcademicYearModel.create({
      institutionId: inst._id,
      label: "2026-2027",
      startsOn: "2026-06-01",
      endsOn: "2027-05-31",
      isCurrent: true
    });
    yearId = String(year._id);

    const pwHash = await hashPassword("StrongPass!2026");

    const admin = await UserModel.create({
      institutionId: inst._id,
      email: "admin@p4.test",
      fullName: "Admin P4",
      passwordHash: pwHash,
      roles: ["administrator"]
    });
    const principal = await UserModel.create({
      institutionId: inst._id,
      email: "principal@p4.test",
      fullName: "Principal P4",
      passwordHash: pwHash,
      roles: ["principal"]
    });
    const hodA = await UserModel.create({
      institutionId: inst._id,
      email: "hoda@p4.test",
      fullName: "HOD Dept A",
      passwordHash: pwHash,
      roles: ["hod"]
    });
    const teacher = await UserModel.create({
      institutionId: inst._id,
      email: "teacher@p4.test",
      fullName: "Teacher A",
      passwordHash: pwHash,
      roles: ["teacher"]
    });
    const studentUserA = await UserModel.create({
      institutionId: inst._id,
      email: "studenta@p4.test",
      fullName: "Aarav One",
      passwordHash: pwHash,
      roles: ["student"]
    });
    const parentUser = await UserModel.create({
      institutionId: inst._id,
      email: "parent@p4.test",
      fullName: "Parent A",
      passwordHash: pwHash,
      roles: ["parent"]
    });

    const deptA = await DepartmentModel.create({
      institutionId: inst._id,
      name: "Computer Science",
      code: "CSE",
      hodUserId: hodA._id
    });
    const deptB = await DepartmentModel.create({
      institutionId: inst._id,
      name: "Mechanical",
      code: "ME"
    });
    deptBId = String(deptB._id);

    const groupA = await AcademicGroupModel.create({
      institutionId: inst._id,
      academicYearId: year._id,
      departmentId: deptA._id,
      kind: "batch",
      label: "CSE-A",
      code: "CSEA"
    });
    const groupB = await AcademicGroupModel.create({
      institutionId: inst._id,
      academicYearId: year._id,
      departmentId: deptB._id,
      kind: "batch",
      label: "ME-A",
      code: "MEA"
    });
    groupAId = String(groupA._id);
    groupBId = String(groupB._id);

    const subjA = await SubjectModel.create({
      institutionId: inst._id,
      departmentId: deptA._id,
      name: "Algorithms",
      code: "CS301"
    });
    subjectAId = String(subjA._id);

    await TeachingAssignmentModel.create({
      institutionId: inst._id,
      academicYearId: year._id,
      facultyId: new mongoose.Types.ObjectId(),
      teacherUserId: teacher._id,
      groupId: groupA._id,
      subjectId: subjA._id,
      status: "active"
    });

    const stA = await StudentProfileModel.create({
      institutionId: inst._id,
      userId: studentUserA._id,
      fullName: "Aarav One",
      rollNo: "CSE-01",
      email: "studenta@p4.test",
      classLabel: "CSE-A",
      currentGroupId: groupA._id,
      departmentId: deptA._id,
      isAdult: false
    });
    const stB = await StudentProfileModel.create({
      institutionId: inst._id,
      fullName: "=CMD|' /C calc'!A0", // Formula-injection payload test!
      rollNo: "CSE-02",
      email: "studentb@p4.test",
      classLabel: "CSE-A",
      currentGroupId: groupA._id,
      departmentId: deptA._id,
      isAdult: false
    });
    const stOther = await StudentProfileModel.create({
      institutionId: inst._id,
      fullName: "Meera Other Dept",
      rollNo: "ME-01",
      email: "meera@p4.test",
      classLabel: "ME-A",
      currentGroupId: groupB._id,
      departmentId: deptB._id,
      isAdult: false
    });
    studentAId = String(stA._id);
    studentBId = String(stB._id);
    studentOtherDeptId = String(stOther._id);

    await GuardianLinkModel.create({
      institutionId: inst._id,
      guardianUserId: parentUser._id,
      studentId: stA._id,
      relationship: "mother",
      status: "active",
      consentStatus: "granted",
      verifiedByUserId: admin._id
    });

    await AttendanceSessionModel.create({
      institutionId: inst._id,
      academicYearId: year._id,
      groupId: groupA._id,
      subjectId: subjA._id,
      recordedByUserId: teacher._id,
      date: "2026-12-20",
      periodLabel: "Lecture 1",
      status: "submitted",
      entries: [
        { studentId: stA._id, status: "present" },
        { studentId: stB._id, status: "absent" }
      ]
    });

    const loginAs = async (email: string) => {
      const r = await request(app).post("/api/v1/auth/login").send({ email, password: "StrongPass!2026" });
      expect(r.status).toBe(200);
      return extractCookies(r);
    };

    ({ cookie: adminCookie, csrf: adminCsrf } = await loginAs(admin.email));
    ({ cookie: principalCookie } = await loginAs(principal.email));
    ({ cookie: hodACookie, csrf: hodACsrf } = await loginAs(hodA.email));
    ({ cookie: teacherCookie, csrf: teacherCsrf } = await loginAs(teacher.email));
    ({ cookie: studentACookie, csrf: studentACsrf } = await loginAs(studentUserA.email));
    ({ cookie: parentCookie } = await loginAs(parentUser.email));
  });

  afterAll(async () => {
    delete process.env.REQUIRE_ADMIN_MFA;
    await mongoose.disconnect();
  });

  it("uses OWASP scrypt(65536,8,2) and transparently rehashes legacy p=1 hashes on login", async () => {
    const newHash = await hashPassword("BenchTest!2026");
    expect(newHash.startsWith(`scrypt$${SCRYPT_N}$8$${SCRYPT_P}$`)).toBe(true);

    const salt = crypto.randomBytes(16).toString("hex");
    const derived = await new Promise<Buffer>((res, rej) =>
      crypto.scrypt("LegacyPass!2026", salt, 64, { N: 65536, r: 8, p: 1, maxmem: 134217728 }, (e, b) =>
        e ? rej(e) : res(b)
      )
    );
    const legacyHash = `scrypt$65536$8$1$${salt}$${derived.toString("hex")}`;
    expect(needsPasswordRehash(legacyHash)).toBe(true);

    await UserModel.create({
      institutionId: instId,
      email: "legacy@p4.test",
      fullName: "Legacy User",
      passwordHash: legacyHash,
      roles: ["student"]
    });
    const r = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "legacy@p4.test", password: "LegacyPass!2026" });
    expect(r.status).toBe(200);

    const updated = await UserModel.findOne({ email: "legacy@p4.test" }).select("+passwordHash").lean();
    expect(needsPasswordRehash(updated!.passwordHash)).toBe(false);
  });

  it("encrypts TOTP secrets at rest, prevents replay, consumes 64-bit recovery codes atomically, and enforces mandatory admin MFA", async () => {
    const setupRes = await request(app)
      .post("/api/v1/auth/mfa/setup")
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf)
      .send({});
    expect(setupRes.status).toBe(200);
    const { secret } = setupRes.body;

    // Secret MUST be stored AES-256-GCM encrypted, never plaintext Base32
    const storedBefore = await MfaFactorModel.findOne({}).select("+secretCiphertext +secretBase32").lean();
    expect(storedBefore?.secretCiphertext && isEncryptedSecret(storedBefore.secretCiphertext)).toBe(true);
    expect(storedBefore?.secretCiphertext).not.toContain(secret);
    expect(storedBefore?.secretBase32).toBeUndefined();

    const codeNow = computeTotpCode(secret);
    const confirmRes = await request(app)
      .post("/api/v1/auth/mfa/confirm")
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf)
      .send({ code: codeNow });
    expect(confirmRes.status).toBe(200);
    const recoveryCode = confirmRes.body.recoveryCodes[0] as string;
    expect(recoveryCode).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);

    // Replaying the exact same TOTP step MUST fail
    const replayRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@p4.test", password: "StrongPass!2026", mfaCode: codeNow });
    expect(replayRes.status).toBe(401);

    // Recovery code works exactly once
    const recOk = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@p4.test", password: "StrongPass!2026", mfaCode: recoveryCode });
    expect(recOk.status).toBe(200);
    ({ cookie: adminCookie, csrf: adminCsrf } = extractCookies(recOk));

    const recReuse = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@p4.test", password: "StrongPass!2026", mfaCode: recoveryCode });
    expect(recReuse.status).toBe(401);

    // Mandatory admin MFA policy blocks disabling MFA & blocks unenrolled admin access
    process.env.REQUIRE_ADMIN_MFA = "true";
    const blockDisable = await request(app)
      .post("/api/v1/auth/mfa/disable")
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf)
      .send({ currentPassword: "StrongPass!2026" });
    expect(blockDisable.status).toBe(403);
    expect(blockDisable.body.error.code).toBe("MFA_MANDATORY");

    await UserModel.create({
      institutionId: instId,
      email: "newadmin@p4.test",
      fullName: "Unenrolled Admin",
      passwordHash: await hashPassword("StrongPass!2026"),
      roles: ["administrator"]
    });
    const unenrolledLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "newadmin@p4.test", password: "StrongPass!2026" });
    expect(unenrolledLogin.status).toBe(200);
    expect(unenrolledLogin.body.user.mfaEnrollmentRequired).toBe(true);
    const restricted = extractCookies(unenrolledLogin);
    const blockedDash = await request(app)
      .get("/api/v1/analytics/dashboard")
      .set("Cookie", restricted.cookie);
    expect(blockedDash.status).toBe(403);
    expect(blockedDash.body.error.code).toBe("MFA_ENROLLMENT_REQUIRED");
    delete process.env.REQUIRE_ADMIN_MFA;
  });

  it("enforces HOD scope on marks approval, validates cohort enrollment, populates names, and audits post-publish corrections", async () => {
    const deptBAssessment = await AssessmentModel.create({
      institutionId: instId,
      academicYearId: yearId,
      groupId: groupBId,
      subjectId: subjectAId,
      createdByUserId: new mongoose.Types.ObjectId(),
      title: "ME Exam",
      assessmentType: "internal",
      date: "2026-12-22",
      maxMarks: 100,
      passingMarks: 40,
      status: "submitted",
      marks: []
    });

    // HOD of Dept A MUST be denied approving Dept B exam
    const crossDeptApprove = await request(app)
      .post(`/api/v1/assessments/${deptBAssessment._id}/transition`)
      .set("Cookie", hodACookie)
      .set("X-CSRF-Token", hodACsrf)
      .send({ action: "approve" });
    expect(crossDeptApprove.status).toBe(403);

    // Dept A exam: reject out-of-cohort student ID injection
    const createA = await request(app)
      .post("/api/v1/assessments")
      .set("Cookie", teacherCookie)
      .set("X-CSRF-Token", teacherCsrf)
      .send({
        academicYearId: yearId,
        groupId: groupAId,
        subjectId: subjectAId,
        title: "Algorithms Midterm",
        assessmentType: "internal",
        date: "2026-12-23",
        maxMarks: 50,
        passingMarks: 20
      });
    expect(createA.status).toBe(201);
    const examId = createA.body._id as string;

    const badCohort = await request(app)
      .put(`/api/v1/assessments/${examId}/marks`)
      .set("Cookie", teacherCookie)
      .set("X-CSRF-Token", teacherCsrf)
      .send({ marks: [{ studentId: studentOtherDeptId, marksObtained: 40, attendanceState: "present" }] });
    expect(badCohort.status).toBe(400);

    const saveOk = await request(app)
      .put(`/api/v1/assessments/${examId}/marks`)
      .set("Cookie", teacherCookie)
      .set("X-CSRF-Token", teacherCsrf)
      .send({
        marks: [
          { studentId: studentAId, marksObtained: 45, attendanceState: "present" },
          { studentId: studentBId, marksObtained: 32, attendanceState: "present" }
        ]
      });
    expect(saveOk.status).toBe(200);

    // Submit -> Approve (HOD A) -> Publish (HOD A)
    expect((await request(app).post(`/api/v1/assessments/${examId}/transition`).set("Cookie", teacherCookie).set("X-CSRF-Token", teacherCsrf).send({ action: "submit" })).status).toBe(200);
    expect((await request(app).post(`/api/v1/assessments/${examId}/transition`).set("Cookie", hodACookie).set("X-CSRF-Token", hodACsrf).send({ action: "approve" })).status).toBe(200);
    expect((await request(app).post(`/api/v1/assessments/${examId}/transition`).set("Cookie", hodACookie).set("X-CSRF-Token", hodACsrf).send({ action: "publish" })).status).toBe(200);

    // Student list response populates real name/rollNo and strips classmate rows
    const stList = await request(app).get("/api/v1/assessments").set("Cookie", studentACookie);
    expect(stList.status).toBe(200);
    const myExam = stList.body.data.find((a: { _id: string }) => a._id === examId);
    expect(myExam.marks).toHaveLength(1);
    expect(myExam.marks[0].studentName).toBe("Aarav One");
    expect(myExam.marks[0].rollNo).toBe("CSE-01");

    // Controlled post-publish correction logs audit reason
    const correctRes = await request(app)
      .post(`/api/v1/assessments/${examId}/correct`)
      .set("Cookie", hodACookie)
      .set("X-CSRF-Token", hodACsrf)
      .send({
        reason: "Verified re-totalled Q3 bonus mark.",
        marks: [{ studentId: studentAId, marksObtained: 47, attendanceState: "present" }]
      });
    expect(correctRes.status).toBe(200);
    const auditEntry = await AuditLogModel.findOne({ action: "assessment.marks_corrected_post_publish" }).lean();
    expect(auditEntry).not.toBeNull();
  });

  it("blocks unauthorized notice read-marking and serves all 6 role dashboards + formula-safe CSV reports", async () => {
    const privateStaffNotice = await NoticeModel.create({
      institutionId: instId,
      authorUserId: new mongoose.Types.ObjectId(),
      title: "Staff Only",
      body: "Private department memo",
      audienceType: "department",
      audienceId: deptBId,
      status: "published",
      readByUserIds: []
    });

    const probeRead = await request(app)
      .post(`/api/v1/notices/${privateStaffNotice._id}/read`)
      .set("Cookie", studentACookie)
      .set("X-CSRF-Token", studentACsrf);
    expect(probeRead.status).toBe(404);

    // All 6 dashboards respond with exact kind
    const checks: Array<[string, string]> = [
      [adminCookie, "administrator"],
      [principalCookie, "principal"],
      [hodACookie, "hod"],
      [teacherCookie, "teacher"],
      [studentACookie, "student"],
      [parentCookie, "parent"]
    ];
    for (const [cookie, expectedKind] of checks) {
      const r = await request(app).get("/api/v1/analytics/dashboard").set("Cookie", cookie);
      expect(r.status).toBe(200);
      expect(r.body.dashboard.kind).toBe(expectedKind);
    }

    // Parent denied unlinked child dashboard
    const badChild = await request(app)
      .get(`/api/v1/analytics/dashboard?studentId=${studentBId}`)
      .set("Cookie", parentCookie);
    expect(badChild.status).toBe(403);

    // Student denied classmate attendance report and leadership summary report
    expect((await request(app).get(`/api/v1/reports/attendance-student?studentId=${studentBId}`).set("Cookie", studentACookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/reports/institution-summary").set("Cookie", studentACookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/reports/attendance-group").set("Cookie", studentACookie)).status).toBe(403);

    // CSV formula-injection neutralization verified on real DB row + unit helper
    expect(neutralizeCsvCell("=CMD|' /C calc'!A0")).toBe('"\'=CMD|\' /C calc\'!A0"');
    const csvRes = await request(app)
      .get("/api/v1/reports/attendance-student?format=csv")
      .set("Cookie", adminCookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(csvRes.text).toContain('"\'=CMD|\' /C calc\'!A0"');
  });
});
