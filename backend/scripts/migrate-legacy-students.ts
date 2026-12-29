import mongoose from "mongoose";
import { InstitutionModel, StudentProfileModel } from "../src/modules/core/models.js";

/**
 * Idempotent legacy student migration script (DRY-RUN BY DEFAULT).
 *
 * Maps legacy `students` collection documents ({ name, rollNo, className, email, phone, dob, address })
 * into Scholia `studentprofiles` scoped to a target Institution.
 *
 * Safety guards:
 * - Refuses to connect to non-loopback MongoDB unless --allow-remote-migration is passed explicitly.
 * - Dry-run by default: pass --apply to actually insert/update records.
 * - Never deletes or modifies the source legacy `students` collection.
 */
interface LegacyStudentDoc {
  _id: mongoose.Types.ObjectId;
  name?: string;
  rollNo?: string;
  className?: string;
  email?: string;
  phone?: string;
  dob?: string;
  address?: string;
}

async function run(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const apply = args.has("--apply");
  const allowRemote = args.has("--allow-remote-migration");
  const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/studentDB";
  const institutionCode = (process.env.TARGET_INSTITUTION_CODE || "MAIN").toUpperCase();

  const isLoopback =
    mongoUri.startsWith("mongodb://127.0.0.1:") || mongoUri.startsWith("mongodb://localhost:");
  if (!isLoopback && !allowRemote) {
    throw new Error(
      "Safety stop: refusing non-loopback MONGODB_URI without explicit --allow-remote-migration flag."
    );
  }

  await mongoose.connect(mongoUri);
  try {
    const institution = await InstitutionModel.findOne({ code: institutionCode }).lean();
    if (!institution) {
      throw new Error(
        `Target institution with code "${institutionCode}" not found. Provision the institution first.`
      );
    }

    const legacyCollection = mongoose.connection.collection<LegacyStudentDoc>("students");
    const legacyDocs = await legacyCollection.find({}).toArray();

    let planned = 0;
    let skipped = 0;
    let inserted = 0;

    for (const doc of legacyDocs) {
      const fullName = doc.name?.trim();
      const rollNo = doc.rollNo?.trim();
      const classLabel = doc.className?.trim() || "Unassigned";

      if (!fullName || !rollNo) {
        skipped++;
        continue;
      }

      const exists = await StudentProfileModel.findOne({
        institutionId: institution._id,
        rollNo
      }).lean();

      if (exists) {
        skipped++;
        continue;
      }

      planned++;
      if (apply) {
        await StudentProfileModel.create({
          institutionId: institution._id,
          fullName,
          rollNo,
          classLabel,
          email: doc.email?.trim() || undefined,
          phone: doc.phone?.trim() || undefined,
          status: "active",
          isAdult: false
        });
        inserted++;
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "APPLY" : "DRY_RUN",
          institutionCode,
          legacyTotal: legacyDocs.length,
          plannedNewProfiles: planned,
          skippedExistingOrIncomplete: skipped,
          inserted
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
  console.error("Migration script failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
