import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import {
  AuditLogModel,
  InstitutionModel,
  PasswordResetTokenModel,
  SessionModel,
  UserModel
} from "../src/modules/core/models.js";
import { MfaFactorModel } from "../src/modules/operations/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Incident-response script: rotate ALL 6 DEMO-ACADEMY passwords (including demo admin),
 * revoke all active DEMO-ACADEMY sessions & unused reset tokens, and inspect MFA status
 * for unexpected enrollment — WITHOUT touching academic data, MAIN institution, staging,
 * or legacy studentDB.
 *
 * Usage (owner's private PowerShell, inside sms/backend/):
 *   $sec = Read-Host "Paste scholia_prod MONGODB_URI" -AsSecureString
 *   $env:MONGODB_URI = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
 *   npx tsx scripts/rotate-demo-academy-credentials.ts --confirm-rotation
 *   Remove-Item Env:MONGODB_URI
 *
 * Optional flags:
 *   --dry-run                Inspect sessions, MFA status, and recent auth events without writing.
 *   --reset-demo-admin-mfa   ONLY pass if an unauthorized person enrolled MFA on the demo admin;
 *                            deletes that factor so the owner must re-enroll TOTP on next login.
 *   --allow-loopback-test    Allow 127.0.0.1 / localhost DBs for local automated verification.
 */

const DEMO_CODE = "DEMO-ACADEMY";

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

function generateStrongPassword(): string {
  return `${randomBytes(18).toString("base64url")}!A9`;
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const confirmed = args.includes("--confirm-rotation");
  const resetDemoAdminMfa = args.includes("--reset-demo-admin-mfa");
  const allowLoopback = args.includes("--allow-loopback-test");

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("Missing MONGODB_URI environment variable.");
  const dbName = assertSafeTarget(uri, allowLoopback);
  if (!dryRun && !confirmed) {
    throw new Error("Safety stop: pass --confirm-rotation explicitly to rotate DEMO-ACADEMY credentials.");
  }

  const demoAdminEmail = (process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase() || "admin@demo-academy.scholia.local");
  const targetEmails = [
    demoAdminEmail,
    "principal@demo-academy.scholia.local",
    "hod@demo-academy.scholia.local",
    "teacher@demo-academy.scholia.local",
    "student@demo-academy.scholia.local",
    "parent@demo-academy.scholia.local"
  ];

  await mongoose.connect(uri);
  try {
    const demoInst = await InstitutionModel.findOne({ code: DEMO_CODE }).lean();
    if (!demoInst) {
      throw new Error(`Institution "${DEMO_CODE}" not found in "${dbName}". No changes made.`);
    }
    if (demoInst.code !== DEMO_CODE) {
      throw new Error("Safety stop: institution code mismatch.");
    }

    const instId = demoInst._id;
    const demoUsers = await UserModel.find({
      institutionId: instId,
      email: { $in: targetEmails }
    }).sort({ createdAt: 1 });

    if (demoUsers.length === 0) {
      throw new Error(`No matching DEMO-ACADEMY accounts found under "${DEMO_CODE}".`);
    }

    const userById = new Map(demoUsers.map((u) => [String(u._id), u]));

    // 1. Inspect ALL MFA factors strictly inside DEMO-ACADEMY (never returns secrets or hashes!)
    const mfaFactors = await MfaFactorModel.find({ institutionId: instId })
      .select("userId enabled verifiedAt createdAt updatedAt recoveryCodeHashes")
      .lean();

    const mfaReport = mfaFactors.map((f) => {
      const u = userById.get(String(f.userId));
      return {
        email: u?.email ?? "(other demo user)",
        roles: u?.roles ?? [],
        enabled: Boolean(f.enabled),
        verifiedAt: f.verifiedAt ?? null,
        createdAt: f.createdAt ?? null,
        updatedAt: f.updatedAt ?? null,
        recoveryCodesRemaining: Array.isArray(f.recoveryCodeHashes) ? f.recoveryCodeHashes.length : 0
      };
    });

    const unexpectedNonAdminMfa = mfaReport.filter(
      (m) => m.enabled && !m.roles.includes("administrator")
    );
    const adminMfaEnabled = mfaReport.some(
      (m) => m.enabled && m.roles.includes("administrator")
    );

    // 2. Inspect active sessions & recent auth audit events strictly inside DEMO-ACADEMY
    const activeSessionsCount = await SessionModel.countDocuments({
      institutionId: instId,
      revokedAt: { $exists: false }
    });
    const pendingResetTokensCount = await PasswordResetTokenModel.countDocuments({
      institutionId: instId,
      usedAt: { $exists: false }
    });

    const since24h = new Date(Date.now() - 24 * 3600_000);
    const recentAuthEvents = await AuditLogModel.find({
      institutionId: instId,
      createdAt: { $gte: since24h },
      action: { $regex: /^auth\./ }
    })
      .select("action outcome actorUserId createdAt")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const recentAuthSummary = recentAuthEvents.map((ev) => ({
      action: ev.action,
      outcome: ev.outcome,
      email: ev.actorUserId ? userById.get(String(ev.actorUserId))?.email ?? "(demo user)" : "(unknown)",
      at: ev.createdAt
    }));

    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            status: "ROTATION_DRY_RUN",
            database: dbName,
            institutionCode: DEMO_CODE,
            accountsToRotate: demoUsers.map((u) => ({ email: u.email, roles: u.roles })),
            activeSessionsToRevoke: activeSessionsCount,
            unusedResetTokensToDelete: pendingResetTokensCount,
            mfaAudit: {
              adminMfaEnabled,
              unexpectedNonAdminMfaCount: unexpectedNonAdminMfa.length,
              factors: mfaReport
            },
            recentAuthEventsLast24h: recentAuthSummary,
            safetyNote: "Dry-run made zero writes. MAIN institution, academic data, and staging untouched."
          },
          null,
          2
        )
      );
      return;
    }

    // 3. Rotate ALL 6 permanent DEMO-ACADEMY account passwords (including demo admin)
    const rotatedCredentials: Array<{
      role: string;
      email: string;
      newPassword: string;
    }> = [];
    const now = new Date();

    for (const user of demoUsers) {
      const nextPassword = generateStrongPassword();
      const nextHash = await hashPassword(nextPassword);
      await UserModel.updateOne(
        { _id: user._id, institutionId: instId },
        { $set: { passwordHash: nextHash, passwordChangedAt: now, status: "active" } }
      );
      rotatedCredentials.push({
        role: user.roles.join(","),
        email: user.email,
        newPassword: nextPassword
      });
    }

    // 4. Revoke ALL active DEMO-ACADEMY sessions & delete unused reset tokens
    const revokedRes = await SessionModel.updateMany(
      { institutionId: instId, revokedAt: { $exists: false } },
      { $set: { revokedAt: now } }
    );
    const deletedResetRes = await PasswordResetTokenModel.deleteMany({
      institutionId: instId,
      usedAt: { $exists: false }
    });

    // 5. Optional: Reset demo admin MFA ONLY when explicitly requested after unauthorized enrollment
    let demoAdminMfaReset = false;
    if (resetDemoAdminMfa) {
      const demoAdmin = demoUsers.find((u) => u.roles.includes("administrator"));
      if (demoAdmin) {
        const del = await MfaFactorModel.deleteOne({ userId: demoAdmin._id, institutionId: instId });
        demoAdminMfaReset = (del.deletedCount ?? 0) > 0;
      }
    }

    // 6. Record redacted audit event strictly inside DEMO-ACADEMY
    await AuditLogModel.create({
      institutionId: instId,
      actorRoles: ["owner_cli"],
      action: "security.demo_academy_credentials_rotated",
      resourceType: "Institution",
      resourceId: String(instId),
      outcome: "success",
      metadata: {
        rotatedAccounts: rotatedCredentials.length,
        sessionsRevoked: revokedRes.modifiedCount ?? 0,
        resetTokensCleared: deletedResetRes.deletedCount ?? 0,
        demoAdminMfaReset
      }
    });

    console.log(
      JSON.stringify(
        {
          status: "ROTATION_COMPLETE",
          database: dbName,
          institutionCode: DEMO_CODE,
          academicDataPreserved: true,
          mainInstitutionUntouched: true,
          sessionsRevoked: revokedRes.modifiedCount ?? 0,
          unusedResetTokensCleared: deletedResetRes.deletedCount ?? 0,
          demoAdminMfaReset,
          mfaAudit: {
            adminMfaEnabledBefore: adminMfaEnabled,
            unexpectedNonAdminMfaCount: unexpectedNonAdminMfa.length,
            factors: mfaReport,
            actionRequiredIfUnexpected:
              adminMfaEnabled && !resetDemoAdminMfa
                ? "If YOU did NOT enroll that Demo Admin authenticator factor, immediately re-run with --reset-demo-admin-mfa --confirm-rotation and enroll your own TOTP device."
                : unexpectedNonAdminMfa.length > 0
                  ? "Inspect unexpected non-admin MFA factor(s) above immediately."
                  : "No unexpected MFA factors detected."
          },
          recentAuthEventsLast24h: recentAuthSummary,
          newCredentials: rotatedCredentials,
          securityNote:
            "Store these NEW passwords in your private password manager immediately, clear terminal history, and never share or paste them into chat."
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
  console.error("DEMO-ACADEMY rotation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
