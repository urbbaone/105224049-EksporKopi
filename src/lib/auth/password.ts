// src/lib/auth/password.ts
// Hashing dan verifikasi kata sandi menggunakan PBKDF2-HMAC-SHA512 (100.000 iterasi, CSPRNG salt).

import { deriveKey, verifyPassword } from "@/src/lib/crypto/kdf";

const PREFIX = "pbkdf2_sha512";

/**
 * Menghasilkan hash kata sandi berformat:
 * pbkdf2_sha512$<iterations>$<saltHex>$<hashHex>
 */
export function hashPassword(password: string): string {
  const { key, salt, iterations } = deriveKey(password);
  return `${PREFIX}$${iterations}$${salt}$${key.toString("hex")}`;
}

/**
 * Memverifikasi kata sandi terhadap hash tersimpan secara constant-time.
 */
export function verifyStoredPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4) return false;

  const [prefix, iterStr, saltHex, hashHex] = parts;
  if (prefix !== PREFIX || !saltHex || !hashHex) return false;

  const iterations = Number(iterStr);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;

  try {
    const expectedKey = Buffer.from(hashHex, "hex");
    if (expectedKey.length !== 32) return false;
    return verifyPassword(password, expectedKey, saltHex);
  } catch {
    return false;
  }
}
