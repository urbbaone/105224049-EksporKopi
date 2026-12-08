// src/lib/crypto/signature.ts
// Tanda Tangan Digital Ed25519 untuk Verifikasi Dokumen Ekspor (Bagian A — Tugas 3)
// Menggunakan node:crypto (RFC 8032 Ed25519), tanpa algoritma buatan sendiri.

import crypto from "node:crypto";
import {
  getOrCreateActiveSigningKey,
  getPublicKey,
  unwrapPrivateKey,
  type KeyStatus,
} from "@/src/lib/crypto/key-manager";

export interface SignableDocumentFields {
  id: string;
  title: string;
  type: string;
  status: string;
  origin: string;
  grade: string;
  uploader: string;
  notes: string | null;
}

export interface SignedDocumentFields extends SignableDocumentFields {
  signature: string | null;
  signatureAlgorithm: string | null;
  signatureKeyId: string | null;
  payloadHash: string | null;
  verifiedBy: string | null;
  verifiedAt: Date | null;
}

export interface DocumentSignatureMetadata {
  signature: string;
  signatureAlgorithm: "Ed25519";
  signatureKeyId: string;
  payloadHash: string;
  verifiedBy: string;
  verifiedAt: Date;
}

export type VerifyFailureReason =
  | "UNSIGNED"
  | "KEY_NOT_FOUND"
  | "KEY_REVOKED"
  | "KEY_ROTATED_AFTER_DEADLINE"
  | "HASH_MISMATCH"
  | "SIGNATURE_MISMATCH";

export interface VerifyDocumentResult {
  valid: boolean;
  reason: "VALID" | VerifyFailureReason;
  detail: string;
  algorithm?: "Ed25519";
  keyId?: string;
  keyStatus?: KeyStatus | "EXTERNAL_PUBLIC_KEY";
  payloadHash?: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

/**
 * Membentuk representasi JSON kanonik deterministik dari metadata dokumen ekspor
 * beserta hash SHA-256 sebagai digest integritas.
 */
export function canonicalizeDocumentPayload(
  doc: SignableDocumentFields,
  verifiedBy: string,
  verifiedAtIso: string,
  keyId: string
): { canonicalJson: string; payloadHash: string } {
  const canonicalObject = {
    id: doc.id,
    title: doc.title,
    type: doc.type,
    status: doc.status,
    origin: doc.origin,
    grade: doc.grade,
    uploader: doc.uploader,
    notes: doc.notes ?? null,
    verifiedBy,
    verifiedAt: verifiedAtIso,
    keyId,
  };

  const canonicalJson = JSON.stringify(canonicalObject);
  const payloadHash = crypto
    .createHash("sha256")
    .update(canonicalJson, "utf8")
    .digest("hex");

  return { canonicalJson, payloadHash };
}

/**
 * Menandatangani verifikasi dokumen ekspor menggunakan kunci privat Ed25519 ACTIVE
 * yang dibuka di memori server.
 */
export async function signDocumentVerification(options: {
  document: SignableDocumentFields;
  verifierId: string;
  keyId?: string;
}): Promise<DocumentSignatureMetadata> {
  const { document, verifierId, keyId } = options;

  const targetKeyId =
    keyId ?? (await getOrCreateActiveSigningKey(verifierId)).keyId;

  const { privateKeyPem, key } = await unwrapPrivateKey(targetKeyId, ["ACTIVE"]);
  if (key.purpose !== "SIGNING") {
    throw new Error(`Kunci '${targetKeyId}' bukan kunci SIGNING (Ed25519).`);
  }

  const verifiedAt = new Date();
  const verifiedAtIso = verifiedAt.toISOString();
  const { canonicalJson, payloadHash } = canonicalizeDocumentPayload(
    document,
    verifierId,
    verifiedAtIso,
    key.keyId
  );

  const signatureBuffer = crypto.sign(
    null,
    Buffer.from(canonicalJson, "utf8"),
    privateKeyPem
  );

  return {
    signature: signatureBuffer.toString("base64"),
    signatureAlgorithm: "Ed25519",
    signatureKeyId: key.keyId,
    payloadHash,
    verifiedBy: verifierId,
    verifiedAt,
  };
}

/**
 * Memverifikasi tanda tangan digital Ed25519 dokumen secara fail-closed.
 * Dapat menerima overridePublicKeyPem (opsional, untuk pengujian kunci publik eksternal).
 */
export async function verifyDocumentSignature(
  document: SignedDocumentFields,
  overridePublicKeyPem?: string
): Promise<VerifyDocumentResult> {
  if (
    !document.signature ||
    !document.signatureKeyId ||
    !document.verifiedBy ||
    !document.verifiedAt
  ) {
    return {
      valid: false,
      reason: "UNSIGNED",
      detail: "Dokumen belum memiliki tanda tangan digital verifikasi.",
    };
  }

  let publicKeyPem: string;
  let keyStatus: KeyStatus | "EXTERNAL_PUBLIC_KEY" = "EXTERNAL_PUBLIC_KEY";

  if (overridePublicKeyPem) {
    publicKeyPem = overridePublicKeyPem;
  } else {
    const keyRecord = await getPublicKey(document.signatureKeyId);
    if (!keyRecord) {
      return {
        valid: false,
        reason: "KEY_NOT_FOUND",
        keyId: document.signatureKeyId,
        detail: `Kunci publik '${document.signatureKeyId}' tidak ditemukan di registry.`,
      };
    }

    if (keyRecord.status === "REVOKED") {
      return {
        valid: false,
        reason: "KEY_REVOKED",
        keyId: keyRecord.keyId,
        keyStatus: keyRecord.status,
        detail: `Kunci penandatangan '${keyRecord.keyId}' telah dicabut (${keyRecord.revocationReason ?? "kompromi/administratif"}).`,
      };
    }

    if (
      keyRecord.status === "ROTATED" &&
      keyRecord.rotatedAt &&
      document.verifiedAt > keyRecord.rotatedAt
    ) {
      return {
        valid: false,
        reason: "KEY_ROTATED_AFTER_DEADLINE",
        keyId: keyRecord.keyId,
        keyStatus: keyRecord.status,
        detail: "Tanda tangan dibuat setelah kunci dirotasi dan tidak lagi sah.",
      };
    }

    publicKeyPem = keyRecord.publicKeyPem;
    keyStatus = keyRecord.status;
  }

  const verifiedAtIso = document.verifiedAt.toISOString();
  const { canonicalJson, payloadHash } = canonicalizeDocumentPayload(
    document,
    document.verifiedBy,
    verifiedAtIso,
    document.signatureKeyId
  );

  if (document.payloadHash && document.payloadHash !== payloadHash) {
    return {
      valid: false,
      reason: "HASH_MISMATCH",
      keyId: document.signatureKeyId,
      keyStatus,
      payloadHash,
      detail:
        "Hash payload dokumen tidak cocok dengan digest saat penandatanganan (data telah berubah).",
    };
  }

  try {
    const isVerified = crypto.verify(
      null,
      Buffer.from(canonicalJson, "utf8"),
      publicKeyPem,
      Buffer.from(document.signature, "base64")
    );

    if (!isVerified) {
      return {
        valid: false,
        reason: "SIGNATURE_MISMATCH",
        keyId: document.signatureKeyId,
        keyStatus,
        payloadHash,
        detail:
          "Verifikasi tanda tangan Ed25519 gagal: tanda tangan tidak valid atau data dimodifikasi.",
      };
    }

    return {
      valid: true,
      reason: "VALID",
      detail: "Tanda tangan digital Ed25519 valid dan integritas dokumen terjamin.",
      algorithm: "Ed25519",
      keyId: document.signatureKeyId,
      keyStatus,
      payloadHash,
      verifiedBy: document.verifiedBy,
      verifiedAt: verifiedAtIso,
    };
  } catch {
    return {
      valid: false,
      reason: "SIGNATURE_MISMATCH",
      keyId: document.signatureKeyId,
      keyStatus,
      payloadHash,
      detail: "Format tanda tangan atau kunci publik tidak valid.",
    };
  }
}
