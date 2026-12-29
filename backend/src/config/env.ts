import { z } from "zod";

/**
 * Validated environment variable schema.
 *
 * Security notes:
 * - Never logs raw secret values (MONGODB_URI, MFA_ENCRYPTION_KEY, tokens).
 * - In production, MONGODB_URI, FRONTEND_URL, and MFA_ENCRYPTION_KEY are strictly required.
 * - Local development falls back strictly to loopback MongoDB.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/studentDB"),
  FRONTEND_URL: z.string().url().optional(),
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  REQUIRE_ADMIN_MFA: z.enum(["true", "false"]).optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issueFields = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration for fields: ${issueFields}`);
  }

  if (parsed.data.NODE_ENV === "production") {
    if (!source.MONGODB_URI) {
      throw new Error("MONGODB_URI is required when NODE_ENV=production.");
    }
    if (!source.FRONTEND_URL) {
      throw new Error("FRONTEND_URL is required when NODE_ENV=production.");
    }
    if (!source.MFA_ENCRYPTION_KEY) {
      throw new Error(
        "MFA_ENCRYPTION_KEY (32-byte hex/base64 or >=32-char secret) is required when NODE_ENV=production."
      );
    }
  }

  return parsed.data;
}
