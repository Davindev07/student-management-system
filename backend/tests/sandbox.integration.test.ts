import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { CSRF_HEADER_NAME } from "../src/config/rbac.js";
import { InstitutionModel, StudentProfileModel, UserModel } from "../src/modules/core/models.js";
import { AssessmentModel } from "../src/modules/operations/models.js";
import { purgeExpiredSandboxes } from "../src/modules/sandbox/sandbox.service.js";
import { hashPassword } from "../src/utilities/crypto.js";

const TEST_DB_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/scholia_sandbox_test";
if (!TEST_DB_URI.startsWith("mongodb://127.0.0.1:") && !TEST_DB_URI.startsWith("mongodb://localhost:")) {
  throw new Error("Safety stop: sandbox integration tests may only connect to loopback MongoDB.");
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

describe("Self-Service Sample Workspaces & Tenant Isolation", () => {
  const app = createApp({
    studentRepository: dummyRepo,
    allowedOrigin: ORIGIN,
    enableRateLimit: false,
    isProduction: false,
    enableLegacyRoutes: false
  });

  let realInstId = "";
  let realStudentId = "";
  const realOwnerPass = "RealOwnerPass!2026";
  const prevMfaEnv = process.env.REQUIRE_ADMIN_MFA;
  const prevMaxActive = process.env.SANDBOX_MAX_ACTIVE;

  beforeAll(async () => {
    process.env.REQUIRE_ADMIN_MFA = "true";
    process.env.SANDBOX_MAX_ACTIVE = "2";
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    // Seed genuine MAIN owner institution (must NEVER be touched or exposed!)
    const realInst = await InstitutionModel.create({
      name: "Scholia Owner Workspace",
      code: "MAIN",
      type: "college",
      status: "active"
    });
    realInstId = String(realInst._id);
    await UserModel.create({
      institutionId: realInst._id,
      email: "owner.real@example.edu",
      fullName: "Owner Admin",
      passwordHash: await hashPassword(realOwnerPass),
      roles: ["administrator"],
      status: "active"
    });
    const realStu = await StudentProfileModel.create({
      institutionId: realInst._id,
      fullName: "Genuine Student",
      rollNo: "MAIN-001",
      classLabel: "Real Cohort",
      status: "active"
    });
    realStudentId = String(realStu._id);
  });

  afterAll(async () => {
    if (prevMfaEnv === undefined) delete process.env.REQUIRE_ADMIN_MFA;
    else process.env.REQUIRE_ADMIN_MFA = prevMfaEnv;
    if (prevMaxActive === undefined) delete process.env.SANDBOX_MAX_ACTIVE;
    else process.env.SANDBOX_MAX_ACTIVE = prevMaxActive;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("provisions isolated 6-persona college & school sandboxes, enforces role switching, MFA, quotas, expiry, reset, and deletion", async () => {
    const visitorA = request.agent(app);

    // 1. Create College Sandbox A
    const createA = await visitorA
      .post("/api/v1/sandbox/create")
      .set("Origin", ORIGIN)
      .send({
        institutionType: "college",
        workspaceName: "Riverbend Eval",
        fullName: "Scholia Demo Administrator",
        email: "visitor.a@example.edu",
        password: "VisitorAStrong!2026"
      });
    expect(createA.status).toBe(201);
    expect(createA.body.institution.isSandbox).toBe(true);
    expect(createA.body.institution.code).toMatch(/^SBX-/);
    expect(createA.body.user.mfaEnrollmentRequired).toBe(false);
    const csrfA = createA.body.csrfToken as string;
    const instAId = createA.body.institution.id as string;

    // 2. Duplicate global email rejected (409)
    const dupRes = await request(app)
      .post("/api/v1/sandbox/create")
      .set("Origin", ORIGIN)
      .send({
        institutionType: "school",
        email: "visitor.a@example.edu",
        password: "AnotherStrong!2026"
      });
    expect(dupRes.status).toBe(409);

    // 3. Sandbox A Admin sees ONLY its own 17 active students (never MAIN-001!)
    const stuListA = await visitorA.get("/api/v1/students");
    expect(stuListA.status).toBe(200);
    expect(stuListA.body.data.some((s: { rollNo: string }) => s.rollNo === "MAIN-001")).toBe(false);
    const crossRead = await visitorA.get(`/api/v1/students/${realStudentId}/workspace`);
    expect(crossRead.status).toBe(404);

    // 4. Switch across all 5 other fictional personas inside Sandbox A (rotates session + CSRF)
    let currentCsrf = csrfA;
    for (const [role, expectedName] of [
      ["principal", "Dr. Ananya Mehta"],
      ["hod", "Rohan Shah"],
      ["teacher", "Priya Desai"],
      ["student", "Aarav Joshi"],
      ["parent", "Rajesh Joshi"]
    ] as const) {
      const sw = await visitorA
        .post("/api/v1/sandbox/switch-role")
        .set("Origin", ORIGIN)
        .set(CSRF_HEADER_NAME, currentCsrf)
        .send({ role });
      expect(sw.status).toBe(200);
      expect(sw.body.user.fullName).toBe(expectedName);
      expect(sw.body.csrfToken).not.toBe(currentCsrf);
      currentCsrf = sw.body.csrfToken;

      const dash = await visitorA.get("/api/v1/analytics/dashboard");
      expect(dash.status).toBe(200);

      if (role === "student" || role === "parent") {
        const ass = await visitorA.get("/api/v1/assessments");
        const list = ass.body.data as Array<{ status: string; marks: unknown[] }>;
        expect(list.length).toBeGreaterThan(0);
        expect(list.every((a) => a.status === "published")).toBe(true);
        expect(list.every((a) => a.marks.length === 1)).toBe(true);
      }
    }

    // 5. Switch back to admin, reset synthetic data cleanly
    const backAdmin = await visitorA
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set(CSRF_HEADER_NAME, currentCsrf)
      .send({ role: "administrator" });
    expect(backAdmin.status).toBe(200);
    currentCsrf = backAdmin.body.csrfToken;

    const resetRes = await visitorA
      .post("/api/v1/sandbox/reset")
      .set("Origin", ORIGIN)
      .set(CSRF_HEADER_NAME, currentCsrf);
    expect(resetRes.status).toBe(200);
    expect(await AssessmentModel.countDocuments({ institutionId: instAId })).toBe(8);

    // 6. Genuine MAIN admin STILL requires mandatory MFA and CANNOT call /sandbox/switch-role (403 SANDBOX_ONLY)
    const realAdmin = request.agent(app);
    const realLogin = await realAdmin
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "owner.real@example.edu", password: realOwnerPass });
    expect(realLogin.status).toBe(200);
    expect(realLogin.body.user.mfaEnrollmentRequired).toBe(true);
    const realSwitchBlocked = await realAdmin
      .post("/api/v1/sandbox/switch-role")
      .set("Origin", ORIGIN)
      .set(CSRF_HEADER_NAME, realLogin.body.csrfToken)
      .send({ role: "student" });
    expect(realSwitchBlocked.status).toBe(403);

    // 7. Create School Sandbox B (hits cap = 2, then 3rd gets 503 SANDBOX_CAPACITY_REACHED!)
    const visitorB = request.agent(app);
    const createB = await visitorB
      .post("/api/v1/sandbox/create")
      .set("Origin", ORIGIN)
      .send({
        institutionType: "school",
        email: "visitor.b@example.edu",
        password: "VisitorBStrong!2026"
      });
    expect(createB.status).toBe(201);
    const instBId = createB.body.institution.id as string;

    const createC = await request(app)
      .post("/api/v1/sandbox/create")
      .set("Origin", ORIGIN)
      .send({
        institutionType: "college",
        email: "visitor.c@example.edu",
        password: "VisitorCStrong!2026"
      });
    expect(createC.status).toBe(503);
    expect(createC.body.error.code).toBe("SANDBOX_CAPACITY_REACHED");

    // 8. Sandbox B expires -> login blocked (403 SANDBOX_EXPIRED) -> purge removes ONLY B, keeps MAIN & A!
    await InstitutionModel.updateOne({ _id: instBId }, { $set: { sandboxExpiresAt: new Date(Date.now() - 60_000) } });
    const expiredLogin = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "visitor.b@example.edu", password: "VisitorBStrong!2026" });
    expect(expiredLogin.status).toBe(403);
    expect(expiredLogin.body.error.code).toBe("SANDBOX_EXPIRED");
    expect(await purgeExpiredSandboxes()).toBe(1);
    expect(await InstitutionModel.findById(instBId)).toBeNull();
    expect(await InstitutionModel.findById(realInstId)).not.toBeNull();

    // 9. Sandbox A self-deletes cleanly; MAIN completely untouched!
    const delA = await visitorA
      .delete("/api/v1/sandbox")
      .set("Origin", ORIGIN)
      .set(CSRF_HEADER_NAME, currentCsrf);
    expect(delA.status).toBe(200);
    expect(await InstitutionModel.findById(instAId)).toBeNull();
    expect(await StudentProfileModel.countDocuments({ institutionId: realInstId })).toBe(1);

    // 10. Email-ownership boundary: an unverified sandbox cannot shadow a genuine invited account
    const squatRes = await request(app)
      .post("/api/v1/sandbox/create")
      .set("Origin", ORIGIN)
      .send({
        institutionType: "college",
        email: "invited.later@example.edu",
        password: "SquatterPass!2026"
      });
    expect(squatRes.status).toBe(201);
    const realInvited = await UserModel.create({
      institutionId: realInstId,
      email: "invited.later@example.edu",
      fullName: "Genuine Invited Staff",
      passwordHash: await hashPassword("GenuineStaff!2026"),
      roles: ["teacher"],
      status: "active"
    });
    const loginReal = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "invited.later@example.edu", password: "GenuineStaff!2026" });
    expect(loginReal.status).toBe(200);
    expect(loginReal.body.user.id).toBe(String(realInvited._id));
    expect(loginReal.body.institution.isSandbox).toBe(false);
    const loginSquatterBlocked = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: "invited.later@example.edu", password: "SquatterPass!2026" });
    expect(loginSquatterBlocked.status).toBe(401);
  });
});
