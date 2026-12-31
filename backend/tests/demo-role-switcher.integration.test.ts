import { createHmac, randomBytes } from "node:crypto";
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
  StudentProfileModel,
  UserModel
} from "../src/modules/core/models.js";
import { MfaFactorModel } from "../src/modules/operations/models.js";
import { encryptSecret, hashPassword } from "../src/utilities/crypto.js";
import { generateBase32Secret } from "../src/utilities/totp.js";

const TEST_DB_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27099/scholia_demo_switcher_test";
if (!TEST_DB_URI.startsWith("mongodb://127.0.0.1:") && !TEST_DB_URI.startsWith("mongodb://localhost:")) {
  throw new Error("Safety stop: demo role switcher tests may only connect to loopback MongoDB.");
}

const ORIGIN = "https://scholia-os.vercel.app";
const dummyRepo = {
  list: async () => [],
  findById: async () => null,
  create: async () => {
    throw new Error("disabled");
  },
  update: async () => null,
  remove: async () => false
};

function decodeBase32(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.replace(/=+$/g, "").replace(/\s+/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error("Invalid base32 secret");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totpNow(secret: string): string {
  const counter = Math.floor(Date.now() / 30000);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac("sha1", decodeBase32(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  return ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

function extractCookies(setCookie: string[] | string | undefined): string[] {
  if (!setCookie) return [];
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  return arr.map((c) => c.split(";")[0]);
}

describe("Permanent Demo Academy Administrator Role Switcher", () => {
  const app = createApp({
    studentRepository: dummyRepo,
    allowedOrigin: ORIGIN,
    enableRateLimit: false,
    isProduction: false,
    enableLegacyRoutes: false
  });

  const prevMfaEnv = process.env.REQUIRE_ADMIN_MFA;
  const prevMfaKey = process.env.MFA_ENCRYPTION_KEY;

  const demoAdminPwd = "DemoAdminStrong!2026";
  const unauthAdminPwd = "OtherAdminStrong!2026";
  const mainAdminPwd = "MainOwnerStrong!2026";
  const studentPwd = "AaravLogin!2026";

  const mainMfaSecret = generateBase32Secret(20);
  let mainInstId = "";
  let demoInstId = "";
  let demoAdminId = "";
  let otherStudentId = "";

  beforeAll(async () => {
    process.env.REQUIRE_ADMIN_MFA = "true";
    process.env.MFA_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    // 1. Genuine MAIN institution + owner admin + MFA
    const mainInst = await InstitutionModel.create({
      name: "Scholia Owner Workspace",
      code: "MAIN",
      type: "college",
      timezone: "Asia/Kolkata",
      requireAdultGuardianConsent: true,
      status: "active"
    });
    mainInstId = String(mainInst._id);
    const mainAdmin = await UserModel.create({
      institutionId: mainInst._id,
      email: "davinpatel.work@gmail.com",
      fullName: "Davin Patel",
      passwordHash: await hashPassword(mainAdminPwd),
      roles: ["administrator"],
      status: "active"
    });
    await MfaFactorModel.create({
      userId: mainAdmin._id,
      institutionId: mainInst._id,
      secretCiphertext: encryptSecret(mainMfaSecret),
      enabled: true,
      verifiedAt: new Date(),
      recoveryCodeHashes: []
    });
    await StudentProfileModel.create({
      institutionId: mainInst._id,
      fullName: "Real Private Student",
      rollNo: "REAL-001",
      classLabel: "Real Cohort",
      status: "active"
    });

    // 2. Permanent DEMO-ACADEMY institution (isSandbox: false) + 6 canonical accounts + extra unallowlisted admin
    const demoInst = await InstitutionModel.create({
      name: "Scholia Demo Academy (Synthetic)",
      code: "DEMO-ACADEMY",
      type: "college",
      timezone: "Asia/Kolkata",
      requireAdultGuardianConsent: true,
      isSandbox: false,
      status: "active"
    });
    demoInstId = String(demoInst._id);

    const demoAdmin = await UserModel.create({
      institutionId: demoInst._id,
      email: "admin@scholia.example",
      fullName: "Scholia Demo Admin",
      passwordHash: await hashPassword(demoAdminPwd),
      roles: ["administrator"],
      status: "active"
    });
    demoAdminId = String(demoAdmin._id);

    await UserModel.create({
      institutionId: demoInst._id,
      email: "other-admin@scholia.example",
      fullName: "Unlisted Demo Admin",
      passwordHash: await hashPassword(unauthAdminPwd),
      roles: ["administrator"],
      status: "active"
    });

    await UserModel.create({
      institutionId: demoInst._id,
      email: "ananya.mehta@scholia.example",
      fullName: "Dr. Ananya Mehta",
      passwordHash: await hashPassword("AnanyaPass!2026"),
      roles: ["principal"],
      status: "active"
    });
    const hodUser = await UserModel.create({
      institutionId: demoInst._id,
      email: "rohan.shah@scholia.example",
      fullName: "Rohan Shah",
      passwordHash: await hashPassword("RohanPass!2026"),
      roles: ["hod"],
      status: "active"
    });
    const teacherUser = await UserModel.create({
      institutionId: demoInst._id,
      email: "priya.desai@scholia.example",
      fullName: "Priya Desai",
      passwordHash: await hashPassword("PriyaPass!2026"),
      roles: ["teacher"],
      status: "active"
    });
    const studentUser = await UserModel.create({
      institutionId: demoInst._id,
      email: "aarav.joshi@scholia.example",
      fullName: "Aarav Joshi",
      passwordHash: await hashPassword(studentPwd),
      roles: ["student"],
      status: "active"
    });
    const parentUser = await UserModel.create({
      institutionId: demoInst._id,
      email: "rajesh.joshi@scholia.example",
      fullName: "Rajesh Joshi",
      passwordHash: await hashPassword("RajeshPass!2026"),
      roles: ["parent"],
      status: "active"
    });

    const ay = await AcademicYearModel.create({
      institutionId: demoInst._id,
      label: "2026-27",
      startsOn: "2026-06-01",
      endsOn: "2027-04-30",
      isCurrent: true,
      status: "active"
    });
    const dept = await DepartmentModel.create({
      institutionId: demoInst._id,
      name: "Computer Science",
      code: "CS",
      hodUserId: hodUser._id,
      status: "active"
    });
    const group = await AcademicGroupModel.create({
      institutionId: demoInst._id,
      academicYearId: ay._id,
      departmentId: dept._id,
      kind: "batch",
      label: "CS Sem 3 A",
      code: "SEM3-A",
      coordinatorUserId: teacherUser._id,
      status: "active"
    });
    await FacultyProfileModel.create({
      institutionId: demoInst._id,
      userId: teacherUser._id,
      fullName: "Priya Desai",
      employeeCode: "FAC-DEMO-001",
      designation: "Assistant Professor",
      departmentId: dept._id,
      email: "priya.desai@scholia.example",
      status: "active"
    });
    const aaravStu = await StudentProfileModel.create({
      institutionId: demoInst._id,
      userId: studentUser._id,
      fullName: "Aarav Joshi",
      rollNo: "DEMO-001",
      classLabel: "CS Sem 3 A",
      departmentId: dept._id,
      currentGroupId: group._id,
      email: "aarav.joshi@scholia.example",
      isAdult: false,
      status: "active"
    });
    const otherStu = await StudentProfileModel.create({
      institutionId: demoInst._id,
      fullName: "Other Cohort Student",
      rollNo: "ECE-001",
      classLabel: "ECE Sem 3 A",
      isAdult: false,
      status: "active"
    });
    otherStudentId = String(otherStu._id);
    await GuardianLinkModel.create({
      institutionId: demoInst._id,
      guardianUserId: parentUser._id,
      studentId: aaravStu._id,
      relationship: "father",
      consentStatus: "not_required",
      status: "active",
      verifiedByUserId: demoAdmin._id
    });
  });

  afterAll(async () => {
    process.env.REQUIRE_ADMIN_MFA = prevMfaEnv;
    process.env.MFA_ENCRYPTION_KEY = prevMfaKey;
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  });

  it("blocks role switching on genuine MAIN institution even for MFA-verified owner", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "davinpatel.work@gmail.com", password: mainAdminPwd, mfaCode: totpNow(mainMfaSecret) });
    expect(login.status).toBe(200);
    expect(login.body.user.canSwitchDemoRoles).toBe(false);
    expect(login.body.institution.id).toBe(mainInstId);

    const sw = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", extractCookies(login.headers["set-cookie"]))
      .set(CSRF_HEADER_NAME, login.body.csrfToken)
      .send({ role: "student" });
    expect(sw.status).toBe(403);
    expect(sw.body.error.code).toBe("SANDBOX_ONLY");
  });

  it("blocks direct non-admin login inside DEMO-ACADEMY from gaining admin via switcher", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "aarav.joshi@scholia.example", password: studentPwd });
    expect(login.status).toBe(200);
    expect(login.body.user.canSwitchDemoRoles).toBe(false);

    const sw = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", extractCookies(login.headers["set-cookie"]))
      .set(CSRF_HEADER_NAME, login.body.csrfToken)
      .send({ role: "administrator" });
    expect(sw.status).toBe(403);
    expect(sw.body.error.code).toBe("DEMO_SWITCH_FORBIDDEN");
  });

  it("blocks unallowlisted admin inside DEMO-ACADEMY from switching roles", async () => {
    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "other-admin@scholia.example", password: unauthAdminPwd });
    expect(login.status).toBe(200);
    expect(login.body.user.canSwitchDemoRoles).toBe(false);

    const sw = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", extractCookies(login.headers["set-cookie"]))
      .set(CSRF_HEADER_NAME, login.body.csrfToken)
      .send({ role: "student" });
    expect(sw.status).toBe(403);
  });

  it("enforces MFA before switching, rotates session/CSRF, isolates permissions, blocks sensitive endpoints, audits switches, and returns to admin", async () => {
    // 1. Before MFA enrollment -> switcher disabled & blocked
    const preMfa = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "admin@scholia.example", password: demoAdminPwd });
    expect(preMfa.status).toBe(200);
    expect(preMfa.body.user.mfaEnrollmentRequired).toBe(true);
    expect(preMfa.body.user.canSwitchDemoRoles).toBe(false);

    const blockedPreMfa = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", extractCookies(preMfa.headers["set-cookie"]))
      .set(CSRF_HEADER_NAME, preMfa.body.csrfToken)
      .send({ role: "principal" });
    expect(blockedPreMfa.status).toBe(403);

    // 2. Enroll MFA on admin@scholia.example
    const preCookies = extractCookies(preMfa.headers["set-cookie"]);
    const setup = await request(app)
      .post("/api/v1/auth/mfa/setup")
      .set("Origin", ORIGIN)
      .set("Cookie", preCookies)
      .set(CSRF_HEADER_NAME, preMfa.body.csrfToken)
      .send({});
    expect(setup.status).toBe(200);

    const confirm = await request(app)
      .post("/api/v1/auth/mfa/confirm")
      .set("Origin", ORIGIN)
      .set("Cookie", preCookies)
      .set(CSRF_HEADER_NAME, preMfa.body.csrfToken)
      .send({ code: totpNow(setup.body.secret) });
    expect(confirm.status).toBe(200);

    const meAfterMfa = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", preCookies);
    expect(meAfterMfa.status).toBe(200);
    expect(meAfterMfa.body.user.canSwitchDemoRoles).toBe(true);
    expect(meAfterMfa.body.user.impersonatedBy).toBeNull();
    expect(meAfterMfa.body.institution.code).toBe("DEMO-ACADEMY");

    // 3. Switch across all 5 personas; verify rotation, real perms, audit & blocked sensitive routes
    let activeCookies = preCookies;
    let activeCsrf = meAfterMfa.body.csrfToken as string;

    const expected: Array<[string, string]> = [
      ["principal", "ananya.mehta@scholia.example"],
      ["hod", "rohan.shah@scholia.example"],
      ["teacher", "priya.desai@scholia.example"],
      ["student", "aarav.joshi@scholia.example"],
      ["parent", "rajesh.joshi@scholia.example"]
    ];

    for (const [role, email] of expected) {
      const prevCookies = activeCookies;
      const prevCsrf = activeCsrf;
      const sw = await request(app)
        .post("/api/v1/sandbox/switch-role")
        .set("Origin", ORIGIN)
        .set("Cookie", prevCookies)
        .set(CSRF_HEADER_NAME, prevCsrf)
        .send({ role });
      expect(sw.status).toBe(200);
      expect(sw.body.user.email).toBe(email);
      expect(sw.body.user.roles).toContain(role);
      expect(sw.body.user.canSwitchDemoRoles).toBe(true);
      expect(sw.body.user.impersonatedBy).toEqual({ email: "admin@scholia.example" });
      expect(sw.body.csrfToken).not.toBe(prevCsrf);

      activeCookies = extractCookies(sw.headers["set-cookie"]);
      activeCsrf = sw.body.csrfToken;

      // Old session cookie MUST be immediately revoked
      const oldCheck = await request(app).get("/api/v1/auth/me").set("Cookie", prevCookies);
      expect(oldCheck.status).toBe(401);

      // Cannot escalate to user management
      const noUsersManage = await request(app)
        .post("/api/v1/users")
        .set("Origin", ORIGIN)
        .set("Cookie", activeCookies)
        .set(CSRF_HEADER_NAME, activeCsrf)
        .send({ email: "bad@example.edu", fullName: "Bad", password: "Password1234!", roles: ["administrator"] });
      expect(noUsersManage.status).toBe(403);
    }

    // While impersonating parent -> cannot access unrelated student
    const deniedOtherStu = await request(app)
      .get(`/api/v1/students/${otherStudentId}`)
      .set("Cookie", activeCookies);
    expect([403, 404]).toContain(deniedOtherStu.status);

    // Sensitive account/MFA/session endpoints MUST be blocked during impersonation
    expect(
      (await request(app).get("/api/v1/auth/mfa/status").set("Cookie", activeCookies)).status
    ).toBe(403);
    expect(
      (await request(app).get("/api/v1/auth/sessions").set("Cookie", activeCookies)).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/auth/change-password")
          .set("Origin", ORIGIN)
          .set("Cookie", activeCookies)
          .set(CSRF_HEADER_NAME, activeCsrf)
          .send({ currentPassword: "x", newPassword: "NewStrongPassword!123" })
      ).status
    ).toBe(403);

    // Sandbox reset/delete MUST remain blocked on permanent DEMO-ACADEMY
    expect(
      (
        await request(app)
          .post("/api/v1/sandbox/reset")
          .set("Origin", ORIGIN)
          .set("Cookie", activeCookies)
          .set(CSRF_HEADER_NAME, activeCsrf)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete("/api/v1/sandbox")
          .set("Origin", ORIGIN)
          .set("Cookie", activeCookies)
          .set(CSRF_HEADER_NAME, activeCsrf)
      ).status
    ).toBe(403);

    // 4. Return to Administrator
    const ret = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", activeCookies)
      .set(CSRF_HEADER_NAME, activeCsrf)
      .send({ role: "administrator" });
    expect(ret.status).toBe(200);
    expect(ret.body.user.email).toBe("admin@scholia.example");
    expect(ret.body.user.roles).toContain("administrator");
    expect(ret.body.user.impersonatedBy).toBeNull();
    expect(ret.body.user.canSwitchDemoRoles).toBe(true);

    const adminCookies = extractCookies(ret.headers["set-cookie"]);
    const adminMfaStatus = await request(app).get("/api/v1/auth/mfa/status").set("Cookie", adminCookies);
    expect(adminMfaStatus.status).toBe(200);

    // 5. Verify audit trail recorded original admin identity & effective role
    const switchEvents = await AuditLogModel.find({
      institutionId: demoInstId,
      action: { $in: ["demo.role_switched", "demo.role_returned_to_admin"] }
    }).lean();
    expect(switchEvents.length).toBeGreaterThanOrEqual(6);
    for (const ev of switchEvents) {
      expect(String(ev.actorUserId)).toBe(demoAdminId);
      expect(ev.metadata?.originalAdminEmail).toBe("admin@scholia.example");
    }

    // 6. Verify continuous revocation when original admin loses MFA mid-impersonation
    const swAgain = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", adminCookies)
      .set(CSRF_HEADER_NAME, ret.body.csrfToken)
      .send({ role: "student" });
    expect(swAgain.status).toBe(200);
    const impCookies = extractCookies(swAgain.headers["set-cookie"]);
    const impCsrf = swAgain.body.csrfToken as string;

    const savedFactor = await MfaFactorModel.findOne({ userId: demoAdminId }).select("+secretCiphertext +recoveryCodeHashes").lean();
    await MfaFactorModel.deleteOne({ userId: demoAdminId });

    const blockedAfterMfaLoss = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", impCookies)
      .set(CSRF_HEADER_NAME, impCsrf)
      .send({ role: "administrator" });
    expect(blockedAfterMfaLoss.status).toBe(401);

    // Restore MFA factor and verify deactivation mid-impersonation also immediately revokes session
    if (savedFactor) {
      await MfaFactorModel.create({
        userId: savedFactor.userId,
        institutionId: savedFactor.institutionId,
        secretCiphertext: savedFactor.secretCiphertext,
        enabled: true,
        verifiedAt: savedFactor.verifiedAt ?? new Date(),
        recoveryCodeHashes: savedFactor.recoveryCodeHashes ?? []
      });
    }
    const adminLogin2 = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "admin@scholia.example", password: demoAdminPwd, mfaCode: confirm.body.recoveryCodes[0] });
    expect(adminLogin2.status).toBe(200);
    const swAgain2 = await request(app)
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set("Cookie", extractCookies(adminLogin2.headers["set-cookie"]))
      .set(CSRF_HEADER_NAME, adminLogin2.body.csrfToken)
      .send({ role: "teacher" });
    expect(swAgain2.status).toBe(200);
    const impCookies2 = extractCookies(swAgain2.headers["set-cookie"]);

    await UserModel.updateOne({ _id: demoAdminId }, { $set: { status: "inactive" } });
    const blockedAfterDeact = await request(app).get("/api/v1/auth/me").set("Cookie", impCookies2);
    expect(blockedAfterDeact.status).toBe(401);
  });
});
