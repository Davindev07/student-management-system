import mongoose from "mongoose";
import { InstitutionModel, UserModel } from "../src/modules/core/models.js";
import { hashPassword } from "../src/utilities/crypto.js";

/**
 * Safe, explicit local-only first-administrator initialization script.
 * Refuses to execute unless ALLOW_LOCAL_BOOTSTRAP=true AND the URI points to
 * loopback MongoDB (127.0.0.1 / localhost). Never runs automatically.
 *
 * Usage (local dev only):
 *   ALLOW_LOCAL_BOOTSTRAP=true \
 *   BOOTSTRAP_DB_URI="mongodb://127.0.0.1:27017/scholia_dev" \
 *   BOOTSTRAP_ADMIN_EMAIL="admin@local.edu" \
 *   BOOTSTRAP_ADMIN_PASSWORD="<10+ char password>" \
 *   npx tsx scripts/bootstrap-admin.ts
 */
async function main(): Promise<void> {
  if (process.env.ALLOW_LOCAL_BOOTSTRAP !== "true") {
    throw new Error("Refusing to run: set ALLOW_LOCAL_BOOTSTRAP=true for explicit local initialization.");
  }

  const uri = process.env.BOOTSTRAP_DB_URI || "";
  if (!uri.startsWith("mongodb://127.0.0.1:") && !uri.startsWith("mongodb://localhost:")) {
    throw new Error("Safety stop: BOOTSTRAP_DB_URI must point to loopback MongoDB only.");
  }

  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || "";
  const fullName = (process.env.BOOTSTRAP_ADMIN_NAME || "Institution Administrator").trim();
  const instName = (process.env.BOOTSTRAP_INSTITUTION_NAME || "Scholia Demo Institution").trim();
  const instType = process.env.BOOTSTRAP_INSTITUTION_TYPE === "college" ? "college" : "school";

  if (!email || password.length < 10) {
    throw new Error("Provide BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 10 characters.");
  }

  await mongoose.connect(uri);
  try {
    let institution = await InstitutionModel.findOne({ code: "DEFAULT" });
    if (!institution) {
      institution = await InstitutionModel.create({
        name: instName,
        code: "DEFAULT",
        type: instType,
        requireAdultGuardianConsent: true
      });
    }

    const existingAdmin = await UserModel.findOne({ institutionId: institution._id, email });
    if (existingAdmin) {
      console.log("Administrator account already exists for this email. No changes made.");
      return;
    }

    const passwordHash = await hashPassword(password);
    await UserModel.create({
      institutionId: institution._id,
      email,
      fullName,
      passwordHash,
      roles: ["administrator"],
      status: "active",
      mustChangePassword: false
    });

    console.log(`Initialized administrator (${email}) for ${institution.name} (${institution.type}).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
