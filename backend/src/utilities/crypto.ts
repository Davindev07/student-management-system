import crypto from "node:crypto";

/**
 * Cryptographic primitives built strictly on Node.js native `node:crypto`
 * (zero third-party native addon compilation risks on Windows or Vercel).
 *
 * - Current password hashing: OWASP Password Storage Cheat Sheet recommended
 *   scrypt parameters (N=65536, r=8, p=2, keylen=64, 128 MiB maxmem).
 *   (Previous Phase 3 used p=1, which is below OWASP guidance; backward-compatible
 *   verification transparently upgrades N=16384 or p=1 hashes on successful login.)
 * - Field-level secret encryption: AES-256-GCM authenticated encryption at rest
 *   for TOTP authenticator secrets. Production fails closed if MFA_ENCRYPTION_KEY
 *   is missing.
 */
export const SCRYPT_N = 65536;
export const SCRYPT_R = 8;
export const SCRYPT_P = 2;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 268435456; // 256 MiB headroom (required bytes ≈ 128 * N * r * p)

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM },
      (err, buf) => (err ? reject(err) : resolve(buf))
    );
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const [, nStr, rStr, pStr, salt, expectedHex] = parts;
  const N = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !expectedHex) {
    return false;
  }

  const maxmem = Math.max(SCRYPT_MAXMEM, 128 * N * r * Math.max(p, 1) * 2);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expectedBuf.length, { N, r, p, maxmem }, (err, buf) =>
      err ? reject(err) : resolve(buf)
    );
  });

  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

/** Returns true when a verified hash uses weaker legacy parameters than current OWASP policy. */
export function needsPasswordRehash(storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return true;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  return N < SCRYPT_N || r < SCRYPT_R || p < SCRYPT_P;
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/* ==========================================================================
   AES-256-GCM Authenticated Encryption for MFA Secrets at Rest
   ========================================================================== */
let ephemeralDevKey: Buffer | null = null;

function resolveMfaKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[a-f\d]{64}$/i.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    const decoded = Buffer.from(raw, "base64");
    if (decoded.length === 32) {
      return decoded;
    }
    if (raw.length >= 32) {
      return crypto.createHash("sha256").update(raw).digest();
    }
    throw new Error("MFA_ENCRYPTION_KEY must be a 32-byte hex/base64 key or >=32-character secret.");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("MFA_ENCRYPTION_KEY is required in production to encrypt authenticator secrets.");
  }

  if (!ephemeralDevKey) {
    ephemeralDevKey = crypto.randomBytes(32);
  }
  return ephemeralDevKey;
}

export function encryptSecret(plaintext: string): string {
  const key = resolveMfaKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `aes256gcm$${iv.toString("base64url")}$${tag.toString("base64url")}$${encrypted.toString("base64url")}`;
}

export function decryptSecret(stored: string): string {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "aes256gcm") {
    throw new Error("Malformed encrypted MFA secret envelope.");
  }
  const key = resolveMfaKey();
  const iv = Buffer.from(parts[1], "base64url");
  const tag = Buffer.from(parts[2], "base64url");
  const ciphertext = Buffer.from(parts[3], "base64url");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function isEncryptedSecret(value: string): boolean {
  return value.startsWith("aes256gcm$");
}
