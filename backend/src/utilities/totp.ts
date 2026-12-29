import crypto from "node:crypto";

/**
 * Dependency-free RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30-second step).
 * Used for administrator and privileged-staff multi-factor authentication.
 */
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function getTotpStep(timestampMs = Date.now()): number {
  return Math.floor(timestampMs / 1000 / 30);
}

export function computeTotpCodeForStep(secretBase32: string, step: number): string {
  const key = decodeBase32(secretBase32);
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(step), 0);

  const hmac = crypto.createHmac("sha1", key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

export function computeTotpCode(secretBase32: string, timestampMs = Date.now()): string {
  return computeTotpCodeForStep(secretBase32, getTotpStep(timestampMs));
}

/**
 * Verifies a 6-digit TOTP code and returns the matching time-step integer
 * (used for atomic replay protection via `lastUsedStep`).
 */
export function findMatchingTotpStep(
  secretBase32: string,
  candidate: string,
  timestampMs = Date.now(),
  windowSteps = 1
): number | null {
  const code = candidate.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return null;

  const baseStep = getTotpStep(timestampMs);
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const step = baseStep + delta;
    const expected = computeTotpCodeForStep(secretBase32, step);
    if (
      expected.length === code.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code))
    ) {
      return step;
    }
  }
  return null;
}

export function verifyTotpCode(
  secretBase32: string,
  candidate: string,
  timestampMs = Date.now(),
  windowSteps = 1
): boolean {
  return findMatchingTotpStep(secretBase32, candidate, timestampMs, windowSteps) !== null;
}

export function buildOtpAuthUri(options: {
  secret: string;
  email: string;
  issuer?: string;
}): string {
  const issuer = encodeURIComponent(options.issuer || "Scholia Academic OS");
  const account = encodeURIComponent(options.email);
  return `otpauth://totp/${issuer}:${account}?secret=${options.secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Generates high-entropy 64-bit one-time recovery codes (8 random bytes each),
 * formatted as XXXX-XXXX-XXXX-XXXX for readable offline storage.
 */
export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(8).toString("hex").toUpperCase();
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(input: string): string {
  return input.trim().toUpperCase();
}
