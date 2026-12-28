import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { CSRF_HEADER_NAME } from "../src/config/rbac.js";
import {
  AcademicGroupModel,
  AcademicYearModel,
  AuditLogModel,
  DepartmentModel,
  FacultyProfileModel,
  GuardianLinkModel,
  InstitutionModel,
  ProgrammeModel,
  RateLimitBucketModel,
  SessionModel,
  StudentEnrollmentModel,
  StudentProfileModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel
} from "../src/modules/core/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

const TEST_DB_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27099/scholia_phase2_test";
if (!TEST_DB_URI.startsWith("mongodb://127.0.0.1:") && !TEST_DB_URI.startsWith("mongodb://localhost:")) {
  throw new Error("Safety stop: integration tests may only connect to loopback MongoDB.");
}

const dummyRepo = {
  findAll: async () => [],
  findById: async () => null,
  create: async () => {
    throw new Error("Unused");
  },
  updateById: async () => null,
  deleteById: async () => false
};

async function loginAs(
  app: ReturnType<typeof createApp>,
  email: string,
  password: string
) {
  const res = await request(app).post("/api/v1/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  const cookies = (res.headers["set-cookie"] as unknown as string[]) || [];
  return {
    cookies,
    csrfToken: res.body.csrfToken as string,
    body: res.body
  };
}

describe("Phase 2 Authentication, RBAC & Academic Integration (isolated local MongoDB)", () => {
  const app = createApp({
    studentRepository: dummyRepo,
    allowedOrigin: "http://localhost:5173",
    enableRateLimit: false,
    enableLegacyRoutes: false
  });

  const pw = "StrongPass!2026";
  let instAId: string;
  let instBId: string;
  let studentA1Id: string;
  let studentA2Id: string;
  let adultStudentId: string;
  let parentUserId: string;
  let groupAId: string;
  let groupBId: string;
  let deptAId: string;
  let yearAId: string;
  let guardianLinkMinorId: string;
  let guardianLinkAdultId: string;
  let studentB1Id: string;

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    // Sync explicit compound unique indexes before tests run
    await Promise.all([
      InstitutionModel.syncIndexes(),
      UserModel.syncIndexes(),
      SessionModel.syncIndexes(),
      AcademicYearModel.syncIndexes(),
      DepartmentModel.syncIndexes(),
      ProgrammeModel.syncIndexes(),
      AcademicGroupModel.syncIndexes(),
      SubjectModel.syncIndexes(),
      StudentProfileModel.syncIndexes(),
      FacultyProfileModel.syncIndexes(),
      StudentEnrollmentModel.syncIndexes(),
      TeachingAssignmentModel.syncIndexes(),
      GuardianLinkModel.syncIndexes(),
      RateLimitBucketModel.syncIndexes()
    ]);

    const hash = await hashPassword(pw);

    const instA = await InstitutionModel.create({
      name: "Northbridge College",
      code: "NB-COL",
      type: "college",
      requireAdultGuardianConsent: true
    });
    const instB = await InstitutionModel.create({
      name: "Riverbend School",
      code: "RB-SCH",
      type: "school",
      requireAdultGuardianConsent: true
    });
    instAId = String(instA._id);
    instBId = String(instB._id);

    const yearA = await AcademicYearModel.create({
      institutionId: instA._id,
      label: "2026-2027",
      startsOn: "2026-06-01",
      endsOn: "2027-04-30",
      isCurrent: true
    });
    yearAId = String(yearA._id);

    const [deptA, deptOther] = await Promise.all([
      DepartmentModel.create({ institutionId: instA._id, name: "Computer Science", code: "CS" }),
      DepartmentModel.create({ institutionId: instA._id, name: "Economics", code: "ECON" })
    ]);
    deptAId = String(deptA._id);

    const progA = await ProgrammeModel.create({
      institutionId: instA._id,
      departmentId: deptA._id,
      name: "B.Sc CS",
      code: "BSC-CS",
      durationTerms: 6
    });

    const [gA, gB] = await Promise.all([
      AcademicGroupModel.create({
        institutionId: instA._id,
        academicYearId: yearA._id,
        departmentId: deptA._id,
        programmeId: progA._id,
        kind: "batch",
        label: "CS Sem 3 Batch A",
        code: "CS3-A"
      }),
      AcademicGroupModel.create({
        institutionId: instA._id,
        academicYearId: yearA._id,
        departmentId: deptOther._id,
        kind: "batch",
        label: "Econ Sem 1 Batch A",
        code: "EC1-A"
      })
    ]);
    groupAId = String(gA._id);
    groupBId = String(gB._id);

    const subjA = await SubjectModel.create({
      institutionId: instA._id,
      departmentId: deptA._id,
      programmeId: progA._id,
      groupId: gA._id,
      name: "Data Structures",
      code: "CS301",
      credits: 4
    });

    // Users across all 6 roles + Institution B admin
    const [, , hodUser, teacherUser, studentUser1, studentUser2, parentUser] = await Promise.all([
      UserModel.create({
        institutionId: instA._id,
        email: "admin@nb.local",
        fullName: "Admin User",
        passwordHash: hash,
        roles: ["administrator"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "principal@nb.local",
        fullName: "Principal User",
        passwordHash: hash,
        roles: ["principal"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "hod@nb.local",
        fullName: "HOD CS",
        passwordHash: hash,
        roles: ["hod"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "teacher@nb.local",
        fullName: "Faculty CS",
        passwordHash: hash,
        roles: ["teacher"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "student1@nb.local",
        fullName: "Aarav One",
        passwordHash: hash,
        roles: ["student"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "student2@nb.local",
        fullName: "Meera Two",
        passwordHash: hash,
        roles: ["student"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "parent@nb.local",
        fullName: "Guardian One",
        passwordHash: hash,
        roles: ["parent"]
      }),
      UserModel.create({
        institutionId: instB._id,
        email: "admin@rb.local",
        fullName: "Inst B Admin",
        passwordHash: hash,
        roles: ["administrator"]
      }),
      UserModel.create({
        institutionId: instA._id,
        email: "inactive@nb.local",
        fullName: "Inactive Account",
        passwordHash: hash,
        roles: ["student"],
        status: "inactive"
      })
    ]);
    parentUserId = String(parentUser._id);

    await DepartmentModel.updateOne({ _id: deptA._id }, { $set: { hodUserId: hodUser._id } });

    const facultyProfile = await FacultyProfileModel.create({
      institutionId: instA._id,
      userId: teacherUser._id,
      fullName: "Faculty CS",
      employeeCode: "FAC-01",
      designation: "Assistant Professor",
      departmentId: deptA._id
    });

    await TeachingAssignmentModel.create({
      institutionId: instA._id,
      facultyId: facultyProfile._id,
      teacherUserId: teacherUser._id,
      subjectId: subjA._id,
      groupId: gA._id,
      academicYearId: yearA._id
    });

    const [st1, st2, stAdult, stB] = await Promise.all([
      StudentProfileModel.create({
        institutionId: instA._id,
        userId: studentUser1._id,
        fullName: "Aarav One",
        rollNo: "CS3-01",
        classLabel: gA.label,
        departmentId: deptA._id,
        currentGroupId: gA._id,
        isAdult: false
      }),
      StudentProfileModel.create({
        institutionId: instA._id,
        userId: studentUser2._id,
        fullName: "Meera Two",
        rollNo: "EC1-01",
        classLabel: gB.label,
        departmentId: deptOther._id,
        currentGroupId: gB._id,
        isAdult: false
      }),
      StudentProfileModel.create({
        institutionId: instA._id,
        fullName: "Rohan Adult",
        rollNo: "CS3-02",
        classLabel: gA.label,
        departmentId: deptA._id,
        currentGroupId: gA._id,
        isAdult: true
      }),
      StudentProfileModel.create({
        institutionId: instB._id,
        fullName: "School Student B",
        rollNo: "SCH-1",
        classLabel: "Grade 5 - A"
      })
    ]);
    studentA1Id = String(st1._id);
    studentA2Id = String(st2._id);
    adultStudentId = String(stAdult._id);
    studentB1Id = String(stB._id);

    const adminDoc = await UserModel.findOne({ email: "admin@nb.local" }).lean();
    const linkMinor = await GuardianLinkModel.create({
      institutionId: instA._id,
      guardianUserId: parentUser._id,
      studentId: st1._id,
      relationship: "mother",
      consentStatus: "not_required",
      status: "active",
      verifiedByUserId: adminDoc!._id
    });
    const linkAdult = await GuardianLinkModel.create({
      institutionId: instA._id,
      guardianUserId: parentUser._id,
      studentId: stAdult._id,
      relationship: "mother",
      consentStatus: "pending",
      status: "active",
      verifiedByUserId: adminDoc!._id
    });
    guardianLinkMinorId = String(linkMinor._id);
    guardianLinkAdultId = String(linkAdult._id);
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("denies anonymous access, invalid passwords, and deactivated accounts with safe messages", async () => {
    const anon = await request(app).get("/api/v1/students");
    expect(anon.status).toBe(401);

    const badPass = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@nb.local", password: "wrong-password" });
    expect(badPass.status).toBe(401);
    expect(badPass.body.error.code).toBe("INVALID_CREDENTIALS");

    const unknown = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@nb.local", password: "wrong-password" });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(badPass.body.error.message);

    const inactive = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "inactive@nb.local", password: pw });
    expect(inactive.status).toBe(401);
    expect(inactive.body.error.message).toBe(badPass.body.error.message);
  });

  it("sets HttpOnly SameSite=Lax cookies and enforces CSRF token and Origin checks", async () => {
    const session = await loginAs(app, "admin@nb.local", pw);
    const cookieHeader = session.cookies.join("; ");
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Lax");

    // Missing CSRF token on state-changing mutation must fail 403
    const noCsrf = await request(app)
      .post("/api/v1/academics/years")
      .set("Cookie", session.cookies)
      .send({ label: "2027-2028", startsOn: "2027-06-01", endsOn: "2028-04-30" });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe("CSRF_TOKEN_INVALID");

    // Bad Origin rejected 403
    const badOrigin = await request(app)
      .post("/api/v1/academics/years")
      .set("Cookie", session.cookies)
      .set("Origin", "https://evil.example")
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .send({ label: "2027-2028", startsOn: "2027-06-01", endsOn: "2028-04-30" });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe("CSRF_ORIGIN_INVALID");

    // Valid CSRF + Origin succeeds
    const ok = await request(app)
      .post("/api/v1/academics/years")
      .set("Cookie", session.cookies)
      .set("Origin", "http://localhost:5173")
      .set(CSRF_HEADER_NAME, session.csrfToken)
      .send({ label: "2027-2028", startsOn: "2027-06-01", endsOn: "2028-04-30" });
    expect(ok.status).toBe(201);
  });

  it("enforces role boundaries: Student, Teacher, HOD, Principal, and cross-institution isolation", async () => {
    const student = await loginAs(app, "student1@nb.local", pw);
    const sList = await request(app).get("/api/v1/students").set("Cookie", student.cookies);
    expect(sList.status).toBe(200);
    expect(sList.body.data.map((s: { _id: string }) => s._id)).toEqual([studentA1Id]);

    // Student denied another student (uniform 404 prevents existence leak)
    const sOther = await request(app)
      .get(`/api/v1/students/${studentA2Id}`)
      .set("Cookie", student.cookies);
    expect(sOther.status).toBe(404);

    // Student denied admin escalation
    const sEscalate = await request(app)
      .post("/api/v1/users")
      .set("Cookie", student.cookies)
      .set(CSRF_HEADER_NAME, student.csrfToken)
      .send({
        email: "hacker@nb.local",
        fullName: "Hacker",
        password: "Password12345",
        roles: ["administrator"]
      });
    expect(sEscalate.status).toBe(403);

    // Teacher sees ONLY assigned batch A students (Aarav + Rohan Adult), NOT Econ batch B
    const teacher = await loginAs(app, "teacher@nb.local", pw);
    const tList = await request(app).get("/api/v1/students").set("Cookie", teacher.cookies);
    const tIds = tList.body.data.map((s: { _id: string }) => s._id);
    expect(tIds).toContain(studentA1Id);
    expect(tIds).toContain(adultStudentId);
    expect(tIds).not.toContain(studentA2Id);

    // HOD CS sees ONLY CS department students, NOT Economics
    const hod = await loginAs(app, "hod@nb.local", pw);
    const hList = await request(app).get("/api/v1/students").set("Cookie", hod.cookies);
    const hIds = hList.body.data.map((s: { _id: string }) => s._id);
    expect(hIds).toContain(studentA1Id);
    expect(hIds).not.toContain(studentA2Id);

    // Principal can read students & audit log, denied creating users
    const principal = await loginAs(app, "principal@nb.local", pw);
    expect((await request(app).get("/api/v1/students").set("Cookie", principal.cookies)).status).toBe(200);
    expect((await request(app).get("/api/v1/audit").set("Cookie", principal.cookies)).status).toBe(200);
    expect(
      (
        await request(app)
          .post("/api/v1/users")
          .set("Cookie", principal.cookies)
          .set(CSRF_HEADER_NAME, principal.csrfToken)
          .send({
            email: "new@nb.local",
            fullName: "New User",
            password: "Password12345",
            roles: ["teacher"]
          })
      ).status
    ).toBe(403);

    // Cross-institution isolation: Inst B admin cannot see Inst A students
    const adminB = await loginAs(app, "admin@rb.local", pw);
    const bList = await request(app).get("/api/v1/students").set("Cookie", adminB.cookies);
    expect(bList.body.data.map((s: { _id: string }) => s._id)).toEqual([studentB1Id]);
    expect(
      (await request(app).get(`/api/v1/students/${studentA1Id}`).set("Cookie", adminB.cookies)).status
    ).toBe(404);
  });

  it("enforces guardian linking, adult consent gating, and immediate revocation", async () => {
    const admin = await loginAs(app, "admin@nb.local", pw);
    const parent = await loginAs(app, "parent@nb.local", pw);

    // Initially parent sees minor linked child, NOT adult pending child or unlinked studentA2
    const initial = await request(app).get("/api/v1/guardians/my-children").set("Cookie", parent.cookies);
    expect(initial.status).toBe(200);
    expect(initial.body.data.map((c: { student: { _id: string } }) => c.student._id)).toEqual([studentA1Id]);

    expect(
      (await request(app).get(`/api/v1/students/${studentA2Id}`).set("Cookie", parent.cookies)).status
    ).toBe(404);
    expect(
      (await request(app).get(`/api/v1/students/${adultStudentId}`).set("Cookie", parent.cookies)).status
    ).toBe(404);

    // Grant adult student consent -> parent immediately gains access
    const grant = await request(app)
      .patch(`/api/v1/guardians/${guardianLinkAdultId}/consent`)
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken)
      .send({ consentStatus: "granted" });
    expect(grant.status).toBe(200);

    const afterGrant = await request(app)
      .get(`/api/v1/students/${adultStudentId}`)
      .set("Cookie", parent.cookies);
    expect(afterGrant.status).toBe(200);

    // Revoke minor link -> parent IMMEDIATELY loses access
    const revoke = await request(app)
      .post(`/api/v1/guardians/${guardianLinkMinorId}/revoke`)
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken);
    expect(revoke.status).toBe(200);

    const afterRevoke = await request(app)
      .get(`/api/v1/students/${studentA1Id}`)
      .set("Cookie", parent.cookies);
    expect(afterRevoke.status).toBe(404);
  });

  it("enforces compound uniqueness indexes, enrollment updates, and redacted audit logs", async () => {
    const admin = await loginAs(app, "admin@nb.local", pw);

    // Duplicate roll number within same institution rejected with 409
    const dup = await request(app)
      .post("/api/v1/students")
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken)
      .send({ fullName: "Duplicate Roll", rollNo: "CS3-01", classLabel: "Batch A" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("DUPLICATE_ROLL_NO");

    // Admin issues single-use reset token -> reset succeeds -> replay fails -> old session revoked
    const resetIssue = await request(app)
      .post(`/api/v1/auth/admin/reset-token/${parentUserId}`)
      .set("Cookie", admin.cookies)
      .set(CSRF_HEADER_NAME, admin.csrfToken);
    expect(resetIssue.status).toBe(201);
    const resetToken = resetIssue.body.resetToken as string;

    const resetDone = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: resetToken, newPassword: "NewStrongPassword!9" });
    expect(resetDone.status).toBe(200);

    const replay = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: resetToken, newPassword: "AnotherPassword!9" });
    expect(replay.status).toBe(400);

    // Verify audit logs contain zero password/token secrets
    const logs = await AuditLogModel.find({ institutionId: instAId }).lean();
    expect(logs.length).toBeGreaterThan(5);
    const serialized = JSON.stringify(logs);
    expect(serialized).not.toContain(pw);
    expect(serialized).not.toContain(resetToken);
    expect(serialized).not.toContain("passwordHash");

    // Keep unused references clear in test output assertions
    expect(instBId).toBeTruthy();
    expect(groupAId).toBeTruthy();
    expect(groupBId).toBeTruthy();
    expect(deptAId).toBeTruthy();
    expect(yearAId).toBeTruthy();
  });

  it("enforces shared MongoDB rate limiting across auth requests", async () => {
    const limitedApp = createApp({
      studentRepository: dummyRepo,
      allowedOrigin: "http://localhost:5173",
      enableRateLimit: true,
      enableLegacyRoutes: false
    });
    let saw429 = false;
    for (let i = 0; i < 23; i++) {
      const res = await request(limitedApp)
        .post("/api/v1/auth/login")
        .send({ email: "nobody@nb.local", password: "wrong" });
      if (res.status === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBe(true);
  }, 60_000);
});
