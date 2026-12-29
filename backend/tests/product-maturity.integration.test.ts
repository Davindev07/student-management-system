import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  InstitutionModel,
  InvitationModel,
  SessionModel,
  UserModel
} from "../src/modules/core/models.js";
import { NoticeModel } from "../src/modules/operations/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

const TEST_DB_URI =
  process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27099/scholia_maturity_test";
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

function extractCookies(res: request.Response): { cookieHeader: string; csrf: string } {
  const setCookies = (res.headers["set-cookie"] as unknown as string[]) || [];
  const pairs = setCookies.map((c) => c.split(";")[0]);
  const csrfPair = pairs.find((p) => p.startsWith("scholia_csrf=")) || "";
  return {
    cookieHeader: pairs.join("; "),
    csrf: csrfPair.split("=")[1] || ""
  };
}

describe("Product Maturity: Invitations, Active Sessions & Action Center", () => {
  const app = createApp({
    studentRepository: dummyRepo,
    isProduction: false,
    enableRateLimit: false,
    enableLegacyRoutes: false
  });

  let instId = "";
  let otherInstId = "";
  let adminCookie = "";
  let adminCsrf = "";
  let teacherCookie = "";
  let teacherCsrf = "";
  let adminUserId = "";

  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    const inst = await InstitutionModel.create({
      name: "Oakridge Maturity Test",
      code: "OAK-MAT",
      type: "school",
      timezone: "Asia/Kolkata"
    });
    instId = String(inst._id);

    const otherInst = await InstitutionModel.create({
      name: "Other Campus",
      code: "OTH-MAT",
      type: "college",
      timezone: "Asia/Kolkata"
    });
    otherInstId = String(otherInst._id);

    const pwHash = await hashPassword("StrongPass!2026");
    const admin = await UserModel.create({
      institutionId: inst._id,
      email: "admin@oak.test",
      fullName: "Oak Admin",
      passwordHash: pwHash,
      roles: ["administrator"],
      status: "active"
    });
    adminUserId = String(admin._id);

    await UserModel.create({
      institutionId: inst._id,
      email: "teacher@oak.test",
      fullName: "Oak Teacher",
      passwordHash: pwHash,
      roles: ["teacher"],
      status: "active"
    });

    const aLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@oak.test", password: "StrongPass!2026" });
    expect(aLogin.status).toBe(200);
    ({ cookieHeader: adminCookie, csrf: adminCsrf } = extractCookies(aLogin));

    const tLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "teacher@oak.test", password: "StrongPass!2026" });
    expect(tLogin.status).toBe(200);
    ({ cookieHeader: teacherCookie, csrf: teacherCsrf } = extractCookies(tLogin));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("hashes invitation tokens, prevents role escalation & concurrent replay, and enforces server-side scope", async () => {
    const createRes = await request(app)
      .post("/api/v1/invitations")
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf)
      .send({
        email: "new.student@oak.test",
        fullName: "Riya Student",
        roles: ["student"],
        expiresInHours: 48
      });
    expect(createRes.status).toBe(201);
    const rawToken = createRes.body.inviteToken as string;
    expect(rawToken.length).toBeGreaterThanOrEqual(32);

    // Stored record contains hash ONLY, never raw token
    const stored = await InvitationModel.findById(createRes.body.invitation._id).lean();
    expect(stored).not.toBeNull();
    expect(stored!.tokenHash).not.toBe(rawToken);

    // Listing omits tokenHash
    const listRes = await request(app)
      .get("/api/v1/invitations")
      .set("Cookie", adminCookie);
    expect(listRes.status).toBe(200);
    expect(JSON.stringify(listRes.body)).not.toContain(stored!.tokenHash);

    // Attempt concurrent redemption + sneaky privilege escalation payload (ignored by server!)
    const [r1, r2] = await Promise.all([
      request(app).post("/api/v1/invitations/accept").send({
        token: rawToken,
        password: "StudentSecurePassword!2026",
        roles: ["administrator"],
        institutionId: otherInstId
      }),
      request(app).post("/api/v1/invitations/accept").send({
        token: rawToken,
        password: "StudentSecurePassword!2026"
      })
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 400]);

    const acceptedBody = r1.status === 201 ? r1.body : r2.body;
    expect(acceptedBody.roles).toEqual(["student"]);
    expect(acceptedBody.institution.code).toBe("OAK-MAT");
  });

  it("revokes and regenerates invitations safely without exposing hashes", async () => {
    const invRes = await request(app)
      .post("/api/v1/invitations")
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf)
      .send({
        email: "parent@oak.test",
        fullName: "Parent One",
        roles: ["parent"]
      });
    const invId = invRes.body.invitation._id as string;
    const oldToken = invRes.body.inviteToken as string;

    const regenRes = await request(app)
      .post(`/api/v1/invitations/${invId}/regenerate`)
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf);
    expect(regenRes.status).toBe(200);
    const newToken = regenRes.body.inviteToken as string;
    expect(newToken).not.toBe(oldToken);

    const oldTry = await request(app)
      .post("/api/v1/invitations/accept")
      .send({ token: oldToken, password: "ParentSecurePassword!2026" });
    expect(oldTry.status).toBe(400);

    const revokeRes = await request(app)
      .delete(`/api/v1/invitations/${invId}`)
      .set("Cookie", adminCookie)
      .set("X-CSRF-Token", adminCsrf);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.invitation.status).toBe("revoked");

    const revokedTry = await request(app)
      .post("/api/v1/invitations/accept")
      .send({ token: newToken, password: "ParentSecurePassword!2026" });
    expect(revokedTry.status).toBe(400);
  });

  it("lists active sessions without token hashes, blocks cross-user revoke, and supports revoke-others", async () => {
    const secondLogin = await request(app)
      .post("/api/v1/auth/login")
      .set("User-Agent", "SecondTestBrowser/1.0")
      .send({ email: "admin@oak.test", password: "StrongPass!2026" });
    expect(secondLogin.status).toBe(200);
    const { cookieHeader: secondCookie, csrf: secondCsrf } = extractCookies(secondLogin);

    const listRes = await request(app).get("/api/v1/auth/sessions").set("Cookie", secondCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(listRes.body)).not.toContain("tokenHash");
    expect(JSON.stringify(listRes.body)).not.toContain("csrfToken");

    const otherAdminSession = listRes.body.data.find((s: { isCurrent: boolean }) => !s.isCurrent);
    expect(otherAdminSession).toBeTruthy();

    // Teacher MUST NOT revoke admin's session
    const crossRevoke = await request(app)
      .delete(`/api/v1/auth/sessions/${otherAdminSession.id}`)
      .set("Cookie", teacherCookie)
      .set("X-CSRF-Token", teacherCsrf);
    expect(crossRevoke.status).toBe(404);

    // Admin revokes other sessions safely while keeping current session valid
    const revokeOthersRes = await request(app)
      .post("/api/v1/auth/sessions/revoke-others")
      .set("Cookie", secondCookie)
      .set("X-CSRF-Token", secondCsrf);
    expect(revokeOthersRes.status).toBe(200);
    expect(revokeOthersRes.body.revokedCount).toBeGreaterThanOrEqual(1);

    const stillActive = await SessionModel.countDocuments({
      userId: adminUserId,
      revokedAt: { $exists: false }
    });
    expect(stillActive).toBe(1);
  });

  it("scopes Action Center strictly to permitted institutional notices", async () => {
    await NoticeModel.create({
      institutionId: instId,
      authorUserId: adminUserId,
      title: "Staff Briefing",
      body: "Tomorrow morning briefing",
      audienceType: "role",
      audienceRole: "teacher",
      priority: "important",
      status: "published",
      readByUserIds: []
    });

    await NoticeModel.create({
      institutionId: otherInstId,
      authorUserId: new mongoose.Types.ObjectId(),
      title: "Other Campus Secret",
      body: "Must never appear",
      audienceType: "institution",
      priority: "important",
      status: "published",
      readByUserIds: []
    });

    const teacherCenter = await request(app)
      .get("/api/v1/workspace/action-center")
      .set("Cookie", teacherCookie);
    expect(teacherCenter.status).toBe(200);
    const titles = teacherCenter.body.items.map((i: { title: string }) => i.title);
    expect(titles).toContain("Staff Briefing");
    expect(titles).not.toContain("Other Campus Secret");
  });
});
