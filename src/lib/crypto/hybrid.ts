// src/lib/crypto/hybrid.ts
// Enkripsi Hibrida (X25519 ECDH + HKDF-SHA256 + AES-256-GCM) untuk Paket Ekspor Rahasia
// Bagian B — Tugas 3 Kriptografi (tidak menciptakan algoritma baru, menggunakan node:crypto)

import crypto from "node:crypto";
import {
  getPublicKey,
  KeyManagementError,
  unwrapPrivateKey,
} from "@/src/lib/crypto/key-manager";

export interface SealedEnvelope {
  version: "1";
  algorithm: "X25519-HKDF-SHA256-AES-256-GCM";
  recipientKeyId: string;
  ephemeralPublicKeyPem: string;
  salt: string; // Base64 (16 bytes)
  iv: string; // Base64 (12 bytes)
  authTag: string; // Base64 (16 bytes)
  ciphertext: string; // Base64
  aadContext: string;
}

const HKDF_INFO_PREFIX = "nusantara-coffee-export:sealed-package:v1";

function deriveSymmetricKey(
  sharedSecret: Buffer,
  salt: Buffer,
  aadContext: string
): Buffer {
  const info = Buffer.from(`${HKDF_INFO_PREFIX}:${aadContext}`, "utf8");
  const derived = crypto.hkdfSync("sha256", sharedSecret, salt, info, 32);
  return Buffer.from(derived);
}

/**
 * Menyegel (mengenkripsi) payload rahasia untuk penerima tertentu menggunakan
 * kunci publik X25519 penerima + ephemeral X25519 keypair + HKDF-SHA256 + AES-256-GCM.
 */
export async function sealExportPackage(options: {
  plaintext: string;
  recipientKeyId: string;
  aadContext: string;
}): Promise<SealedEnvelope> {
  const { plaintext, recipientKeyId, aadContext } = options;

  const recipientKey = await getPublicKey(recipientKeyId);
  if (!recipientKey) {
    throw new KeyManagementError(
      "KEY_NOT_FOUND",
      `Kunci publik penerima '${recipientKeyId}' tidak ditemukan.`
    );
  }
  if (recipientKey.purpose !== "KEY_EXCHANGE") {
    throw new KeyManagementError(
      "KEY_STATUS_INVALID",
      `Kunci '${recipientKeyId}' bukan kunci KEY_EXCHANGE (X25519).`
    );
  }
  if (recipientKey.status === "REVOKED") {
    throw new KeyManagementError(
      "KEY_REVOKED",
      `Kunci penerima '${recipientKeyId}' telah dicabut dan tidak dapat digunakan.`
    );
  }
  if (recipientKey.status !== "ACTIVE") {
    throw new KeyManagementError(
      "KEY_STATUS_INVALID",
      `Kunci penerima '${recipientKeyId}' berstatus '${recipientKey.status}', harus ACTIVE untuk enkripsi baru.`
    );
  }
  if (recipientKey.expiresAt && recipientKey.expiresAt <= new Date()) {
    throw new KeyManagementError(
      "KEY_EXPIRED",
      `Kunci penerima '${recipientKeyId}' telah kedaluwarsa.`
    );
  }

  // Bangkitkan pasangan kunci ephemeral X25519 (Forward Secrecy per paket)
  const ephemeral = crypto.generateKeyPairSync("x25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const sharedSecret = crypto.diffieHellman({
    privateKey: crypto.createPrivateKey(ephemeral.privateKey),
    publicKey: crypto.createPublicKey(recipientKey.publicKeyPem),
  });

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const aesKey = deriveSymmetricKey(sharedSecret, salt, aadContext);

  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv, {
    authTagLength: 16,
  });
  cipher.setAAD(Buffer.from(aadContext, "utf8"));

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    version: "1",
    algorithm: "X25519-HKDF-SHA256-AES-256-GCM",
    recipientKeyId,
    ephemeralPublicKeyPem: ephemeral.publicKey,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
    aadContext,
  };
}

/**
 * Membuka segel (dekripsi) paket terenkripsi secara fail-closed.
 * Menolak jika kunci penerima dicabut (REVOKED), AAD tidak cocok, atau auth tag gagal.
 */
export async function unsealExportPackage(options: {
  envelope: SealedEnvelope;
  expectedAadContext?: string;
}): Promise<string> {
  const { envelope, expectedAadContext } = options;

  if (
    expectedAadContext !== undefined &&
    envelope.aadContext !== expectedAadContext
  ) {
    throw new Error("AAD_MISMATCH: Konteks paket tidak sesuai.");
  }

  // Izinkan ACTIVE dan ROTATED (untuk membuka paket lama sebelum rotasi),
  // tetapi tolak tegas jika REVOKED!
  const { privateKeyPem, key } = await unwrapPrivateKey(
    envelope.recipientKeyId,
    ["ACTIVE", "ROTATED"]
  );

  if (key.purpose !== "KEY_EXCHANGE") {
    throw new KeyManagementError(
      "KEY_STATUS_INVALID",
      `Kunci '${envelope.recipientKeyId}' bukan kunci KEY_EXCHANGE.`
    );
  }

  const sharedSecret = crypto.diffieHellman({
    privateKey: crypto.createPrivateKey(privateKeyPem),
    publicKey: crypto.createPublicKey(envelope.ephemeralPublicKeyPem),
  });

  const salt = Buffer.from(envelope.salt, "base64");
  const iv = Buffer.from(envelope.iv, "base64");
  const authTag = Buffer.from(envelope.authTag, "base64");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64");

  const aesKey = deriveSymmetricKey(sharedSecret, salt, envelope.aadContext);

  const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv, {
    authTagLength: 16,
  });
  decipher.setAAD(Buffer.from(envelope.aadContext, "utf8"));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
