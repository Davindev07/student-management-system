import mongoose from "mongoose";
import { z } from "zod";
import { InstitutionModel, UserModel } from "../src/modules/core/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Owner-operated one-time first-administrator provisioning script (Option B — Clean Launch).
 *
 * Security invariants:
 * - NO default password, NO hardcoded credentials, NO public HTTP bootstrap endpoint.
 * - Creates ZERO fake/demo student records in the production institution.
 * - Refuses non-loopback MongoDB URIs unless --allow-remote-bootstrap is passed explicitly.
 * - Refuses to create a second bootstrap admin if an administrator already exists for the institution.
 * - Hashes the password with OWASP scrypt(65536, 8, 2) and never logs secret values.
 */
const inputSchema = z.object({
  MONGODB_URI: z.string().min(1),
  INSTITUTION_NAME: z.string().trim().min(2).max(160),
  INSTITUTION_CODE: z.string().trim().min(2).max(32).transform((v) => v.toUpperCase()),
  INSTITUTION_TYPE: z.enum(["school", "college"]),
  INSTITUTION_TIMEZONE: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  BOOTSTRAP_ADMIN_EMAIL: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
  BOOTSTRAP_ADMIN_FULL_NAME: z.string().trim().min(2).max(120),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12, "Bootstrap admin password must be at least 12 characters.").max(128)
});

async function run(): Promise<void> {
  const allowRemote = process.argv.includes("--allow-remote-bootstrap");
  const parsed = inputSchema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid bootstrap configuration: ${fields}`);
  }

  const cfg = parsed.data;
  const isLoopback =
    cfg.MONGODB_URI.startsWith("mongodb://127.0.0.1:") ||
    cfg.MONGODB_URI.startsWith("mongodb://localhost:");
  if (!isLoopback && !allowRemote) {
    throw new Error(
      "Safety stop: refusing non-loopback MONGODB_URI without explicit --allow-remote-bootstrap flag."
    );
  }

  await mongoose.connect(cfg.MONGODB_URI);
  try {
    let institution = await InstitutionModel.findOne({ code: cfg.INSTITUTION_CODE }).lean();
    if (!institution) {
      const created = await InstitutionModel.create({
        name: cfg.INSTITUTION_NAME,
        code: cfg.INSTITUTION_CODE,
        type: cfg.INSTITUTION_TYPE,
        timezone: cfg.INSTITUTION_TIMEZONE,
        requireAdultGuardianConsent: true,
        status: "active"
      });
      institution = created.toObject();
    }

    const existingAdmin = await UserModel.findOne({
      institutionId: institution._id,
      roles: "administrator"
    }).lean();
    if (existingAdmin) {
      throw new Error(
        `Bootstrap aborted: an administrator account already exists for institution "${cfg.INSTITUTION_CODE}".`
      );
    }

    const passwordHash = await hashPassword(cfg.BOOTSTRAP_ADMIN_PASSWORD);
    const admin = await UserModel.create({
      institutionId: institution._id,
      email: cfg.BOOTSTRAP_ADMIN_EMAIL,
      fullName: cfg.BOOTSTRAP_ADMIN_FULL_NAME,
      passwordHash,
      roles: ["administrator"],
      status: "active",
      mustChangePassword: false
    });

    console.log(
      JSON.stringify(
        {
          status: "BOOTSTRAPPED",
          institution: {
            name: institution.name,
            code: institution.code,
            type: institution.type
          },
          administrator: {
            id: String(admin._id),
            email: admin.email,
            roles: admin.roles
          },
          fakeRecordsCreated: 0,
          nextStep:
            "Sign in immediately over HTTPS, complete mandatory TOTP MFA enrollment, and store the 8 one-time recovery codes offline."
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
  console.error("Bootstrap failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
