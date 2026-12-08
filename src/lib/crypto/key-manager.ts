// src/lib/crypto/key-manager.ts
// Manajemen siklus hidup kunci kriptografi (Pembangkitan, Penyimpanan Terbungkus, Rotasi, Pencabutan)
// Bagian B — Tugas 3 Kriptografi

import crypto from "node:crypto";
import db from "@/src/lib/db";
import { decrypt, encrypt } from "@/src/lib/crypto/aes";
import type { KeyPurpose, KeyStatus } from "@/src/generated/prisma/client";

export type { KeyPurpose, KeyStatus };

export interface PublicKeyDTO {
  id: string;
  keyId: string;
  purpose: KeyPurpose;
  algorithm: string;
  version: number;
  status: KeyStatus;
  publicKeyPem: string;
  ownerId: string | null;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  revocationReason: string | null;
  expiresAt: Date | null;
  createdAt: Date;
}

export type KeyErrorCode =
  | "KEY_NOT_FOUND"
  | "KEY_REVOKED"
  | "KEY_EXPIRED"
  | "KEY_STATUS_INVALID"
  | "KEY_UNWRAP_FAILED";

export class KeyManagementError extends Error {
  readonly code: KeyErrorCode;

  constructor(code: KeyErrorCode, message: string) {
    super(message);
    this.name = "KeyManagementError";
    this.code = code;
  }
}

const DEV_KEY_WRAPPING_SEED = "nce-dev-fallback-key-wrapping-secret-v1";

/**
 * Menurunkan kunci master 256-bit untuk membungkus (wrap) private key sebelum disimpan di DB.
 */
function resolveWrappingKey(): Buffer {
  const raw =
    process.env.KEY_WRAPPING_SECRET || process.env.DATA_ENCRYPTION_KEY;

  if (raw && raw.trim().length > 0) {
    const trimmed = raw.trim();
    if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      return Buffer.from(trimmed, "hex");
    }
    return crypto.createHash("sha256").update(trimmed).digest();
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "KEY_WRAPPING_SECRET atau DATA_ENCRYPTION_KEY wajib dikonfigurasi di produksi."
    );
  }

  return crypto.createHash("sha256").update(DEV_KEY_WRAPPING_SEED).digest();
}

function toPublicDTO(record: {
  id: string;
  keyId: string;
  purpose: KeyPurpose;
  algorithm: string;
  version: number;
  status: KeyStatus;
  publicKeyPem: string;
  ownerId: string | null;
  rotatedAt: Date | null;
  revokedAt: Date | null;
  revocationReason: string | null;
  expiresAt: Date | null;
  createdAt: Date;
}): PublicKeyDTO {
  return {
    id: record.id,
    keyId: record.keyId,
    purpose: record.purpose,
    algorithm: record.algorithm,
    version: record.version,
    status: record.status,
    publicKeyPem: record.publicKeyPem,
    ownerId: record.ownerId,
    rotatedAt: record.rotatedAt,
    revokedAt: record.revokedAt,
    revocationReason: record.revocationReason,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
  };
}

/**
 * Membangkitkan pasangan kunci asimetris baru (Ed25519 untuk SIGNING, X25519 untuk KEY_EXCHANGE),
 * membungkus private key dengan AES-256-GCM, dan menyimpannya ke database.
 */
export async function generateKeyPair(options: {
  purpose: KeyPurpose;
  ownerId?: string | null;
  expiresInDays?: number;
  version?: number;
}): Promise<PublicKeyDTO> {
  const { purpose, ownerId = null, expiresInDays, version } = options;
  const algorithm = purpose === "SIGNING" ? "Ed25519" : "X25519";

  const { publicKey, privateKey } =
    purpose === "SIGNING"
      ? crypto.generateKeyPairSync("ed25519", {
          publicKeyEncoding: { type: "spki", format: "pem" },
          privateKeyEncoding: { type: "pkcs8", format: "pem" },
        })
      : crypto.generateKeyPairSync("x25519", {
          publicKeyEncoding: { type: "spki", format: "pem" },
          privateKeyEncoding: { type: "pkcs8", format: "pem" },
        });

  const wrappingKey = resolveWrappingKey();
  const wrappedPrivateKey = encrypt(privateKey, wrappingKey).ciphertext;

  const keyId = `key_${purpose.toLowerCase()}_${crypto.randomBytes(8).toString("hex")}`;

  let nextVersion = version;
  if (nextVersion === undefined) {
    const latest = await db.cryptoKey.findFirst({
      where: { purpose, ...(ownerId ? { ownerId } : {}) },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    nextVersion = (latest?.version ?? 0) + 1;
  }

  const expiresAt =
    typeof expiresInDays === "number" && expiresInDays > 0
      ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  const created = await db.cryptoKey.create({
    data: {
      keyId,
      purpose,
      algorithm,
      version: nextVersion,
      status: "ACTIVE",
      publicKeyPem: publicKey,
      wrappedPrivateKey,
      ownerId,
      expiresAt,
    },
  });

  return toPublicDTO(created);
}

/**
 * Mengambil kunci penandatangan ACTIVE terbaru, atau membangkitkan secara otomatis
 * jika sistem belum memiliki kunci penandatangan aktif.
 */
export async function getOrCreateActiveSigningKey(
  ownerId?: string | null
): Promise<PublicKeyDTO> {
  const now = new Date();
  const existing = await db.cryptoKey.findFirst({
    where: {
      purpose: "SIGNING",
      status: "ACTIVE",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    orderBy: [{ version: "desc" }, { createdAt: "desc" }],
  });

  if (existing) {
    return toPublicDTO(existing);
  }

  return generateKeyPair({
    purpose: "SIGNING",
    ownerId: ownerId ?? null,
    expiresInDays: 90,
  });
}

/**
 * Mengambil metadata dan kunci publik berdasarkan keyId (tanpa private key).
 */
export async function getPublicKey(
  keyId: string
): Promise<PublicKeyDTO | null> {
  const record = await db.cryptoKey.findUnique({ where: { keyId } });
  return record ? toPublicDTO(record) : null;
}

/**
 * Mendaftar kunci publik yang tersedia (tidak pernah mengembalikan wrappedPrivateKey).
 */
export async function listPublicKeys(filter?: {
  purpose?: KeyPurpose;
  status?: KeyStatus;
  ownerId?: string;
}): Promise<PublicKeyDTO[]> {
  const records = await db.cryptoKey.findMany({
    where: {
      ...(filter?.purpose ? { purpose: filter.purpose } : {}),
      ...(filter?.status ? { status: filter.status } : {}),
      ...(filter?.ownerId ? { ownerId: filter.ownerId } : {}),
    },
    orderBy: [{ createdAt: "desc" }],
  });
  return records.map(toPublicDTO);
}

/**
 * Membuka bungkus (unwrap) private key di memori server secara fail-closed.
 * Menolak kunci yang dicabut (REVOKED), kedaluwarsa, atau berstatus tidak diizinkan.
 */
export async function unwrapPrivateKey(
  keyId: string,
  allowedStatuses: readonly KeyStatus[] = ["ACTIVE"]
): Promise<{ privateKeyPem: string; key: PublicKeyDTO }> {
  const record = await db.cryptoKey.findUnique({ where: { keyId } });
  if (!record) {
    throw new KeyManagementError(
      "KEY_NOT_FOUND",
      `Kunci dengan keyId '${keyId}' tidak ditemukan.`
    );
  }

  if (record.status === "REVOKED") {
    throw new KeyManagementError(
      "KEY_REVOKED",
      `Kunci '${keyId}' telah dicabut (${record.revocationReason ?? "tanpa alasan"}).`
    );
  }

  if (!allowedStatuses.includes(record.status)) {
    throw new KeyManagementError(
      "KEY_STATUS_INVALID",
      `Kunci '${keyId}' berstatus '${record.status}', tidak dapat digunakan untuk operasi ini.`
    );
  }

  if (record.expiresAt && record.expiresAt <= new Date()) {
    throw new KeyManagementError(
      "KEY_EXPIRED",
      `Kunci '${keyId}' telah kedaluwarsa pada ${record.expiresAt.toISOString()}.`
    );
  }

  try {
    const wrappingKey = resolveWrappingKey();
    const privateKeyPem = decrypt(record.wrappedPrivateKey, wrappingKey);
    return { privateKeyPem, key: toPublicDTO(record) };
  } catch {
    throw new KeyManagementError(
      "KEY_UNWRAP_FAILED",
      `Gagal membuka kunci terenkripsi untuk '${keyId}'.`
    );
  }
}

/**
 * Merotasi kunci: menandai kunci lama sebagai ROTATED (masih dapat dipakai
 * untuk verifikasi historis) dan membangkitkan kunci ACTIVE versi berikutnya.
 */
export async function rotateKey(
  keyId: string,
  actorId?: string | null
): Promise<{ previousKey: PublicKeyDTO; newKey: PublicKeyDTO }> {
  const existing = await db.cryptoKey.findUnique({ where: { keyId } });
  if (!existing) {
    throw new KeyManagementError(
      "KEY_NOT_FOUND",
      `Kunci dengan keyId '${keyId}' tidak ditemukan.`
    );
  }

  if (existing.status === "REVOKED") {
    throw new KeyManagementError(
      "KEY_REVOKED",
      `Kunci '${keyId}' sudah dicabut dan tidak dapat dirotasi. Bangkitkan kunci baru.`
    );
  }

  const now = new Date();
  const updatedOld = await db.cryptoKey.update({
    where: { keyId },
    data: {
      status: "ROTATED",
      rotatedAt: now,
    },
  });

  const newKey = await generateKeyPair({
    purpose: existing.purpose,
    ownerId: actorId ?? existing.ownerId,
    version: existing.version + 1,
    expiresInDays: 90,
  });

  return {
    previousKey: toPublicDTO(updatedOld),
    newKey,
  };
}

/**
 * Mencabut kunci (Revocation): menandai kunci sebagai REVOKED sehingga tidak lagi
 * dipercaya untuk penandatanganan, dekripsi, maupun verifikasi tanda tangan.
 */
export async function revokeKey(
  keyId: string,
  reason: string
): Promise<PublicKeyDTO> {
  const existing = await db.cryptoKey.findUnique({ where: { keyId } });
  if (!existing) {
    throw new KeyManagementError(
      "KEY_NOT_FOUND",
      `Kunci dengan keyId '${keyId}' tidak ditemukan.`
    );
  }

  const updated = await db.cryptoKey.update({
    where: { keyId },
    data: {
      status: "REVOKED",
      revokedAt: new Date(),
      revocationReason: reason.trim() || "Pencabutan administratif",
    },
  });

  return toPublicDTO(updated);
}
