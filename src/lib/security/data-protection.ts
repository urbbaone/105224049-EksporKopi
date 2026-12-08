// src/lib/security/data-protection.ts
// Klasifikasi data & perlindungan data sensitif (AES-256-GCM + redaksi log)

import crypto from "node:crypto";
import { decrypt, encrypt } from "@/src/lib/crypto/aes";

export type DataClassification =
  | "PUBLIC"
  | "INTERNAL"
  | "CONFIDENTIAL"
  | "RESTRICTED";

export interface DataClassificationEntry {
  asset: string;
  classification: DataClassification;
  storageProtection: string;
  transitProtection: string;
  retention: string;
}

/**
 * Matriks klasifikasi data resmi platform Nusantara Coffee Export.
 */
export const DATA_CLASSIFICATION_POLICY: DataClassificationEntry[] = [
  {
    asset: "Katalog Kopi Publik & Halaman Informasi (/origins, /about)",
    classification: "PUBLIC",
    storageProtection: "Akses baca publik, integritas dikontrol Git",
    transitProtection: "TLS 1.2 / TLS 1.3 + HSTS",
    retention: "Selama layanan aktif",
  },
  {
    asset: "Metadata Dokumen Ekspor (title, origin, grade, status)",
    classification: "INTERNAL",
    storageProtection: "PostgreSQL pada jaringan internal (backend_isolated) + RBAC",
    transitProtection: "TLS 1.2 / TLS 1.3 + Cookie HttpOnly",
    retention: "5 tahun (kepatuhan ekspor)",
  },
  {
    asset: "Data PII Pengguna (email, name) & Catatan Dokumen Sensitif (notes)",
    classification: "CONFIDENTIAL",
    storageProtection: "Enkripsi AES-256-GCM (field-level) + redaksi pada log",
    transitProtection: "TLS 1.2 / TLS 1.3 + kontrol kepemilikan (IDOR check)",
    retention: "Selama akun aktif + 1 tahun pasca nonaktif",
  },
  {
    asset: "Kredensial (passwordHash), SESSION_SECRET, DATA_ENCRYPTION_KEY",
    classification: "RESTRICTED",
    storageProtection: "PBKDF2-HMAC-SHA512 (100k iterasi) / env-only (tidak pernah di Git)",
    transitProtection: "TLS 1.3; tidak pernah dikirim ulang ke klien",
    retention: "Rotasi berkala setiap 90 hari atau pasca insiden",
  },
];

const DEV_FALLBACK_SEED = "nce-dev-fallback-encryption-key-seed";

function resolveEncryptionKey(): Buffer {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (raw && raw.trim().length > 0) {
    // Jika hex 64 karakter (32 byte), gunakan langsung; jika tidak, turunkan via SHA-256
    if (/^[0-9a-fA-F]{64}$/.test(raw.trim())) {
      return Buffer.from(raw.trim(), "hex");
    }
    return crypto.createHash("sha256").update(raw.trim()).digest();
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "DATA_ENCRYPTION_KEY wajib dikonfigurasi di lingkungan produksi."
    );
  }

  return crypto.createHash("sha256").update(DEV_FALLBACK_SEED).digest();
}

/**
 * Mengenkripsi field sensitif (kelas CONFIDENTIAL) menggunakan AES-256-GCM.
 */
export function encryptSensitiveField(plaintext: string): string {
  const key = resolveEncryptionKey();
  return encrypt(plaintext, key).ciphertext;
}

/**
 * Mendekripsi field sensitif yang sebelumnya dienkripsi dengan `encryptSensitiveField`.
 */
export function decryptSensitiveField(ciphertextBundle: string): string {
  const key = resolveEncryptionKey();
  return decrypt(ciphertextBundle, key);
}

/**
 * Menyamarkan alamat email untuk pencatatan log keamanan (mencegah kebocoran PII di log).
 * Contoh: "budi.santoso@ekspor.id" -> "bu***@ekspor.id"
 */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 1) {
    return "***";
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  const visible = local.slice(0, 2);
  return `${visible}***${domain}`;
}
