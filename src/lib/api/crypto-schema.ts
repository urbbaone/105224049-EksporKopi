// src/lib/api/crypto-schema.ts
// Skema validasi Zod untuk manajemen kunci dan paket ekspor tersegel (Bagian B)

import { z } from "zod";

export const createKeySchema = z.object({
  purpose: z.enum(["SIGNING", "KEY_EXCHANGE"]),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

export const revokeKeySchema = z.object({
  reason: z.string().trim().min(3, "Alasan pencabutan minimal 3 karakter.").max(200),
});

export const sealPackageSchema = z.object({
  recipientKeyId: z.string().trim().min(5).max(100),
  plaintext: z.string().min(1, "Payload tidak boleh kosong.").max(50_000),
  aadContext: z.string().trim().min(3, "aadContext minimal 3 karakter.").max(200),
});

export const sealedEnvelopeSchema = z.object({
  version: z.literal("1"),
  algorithm: z.literal("X25519-HKDF-SHA256-AES-256-GCM"),
  recipientKeyId: z.string().trim().min(5),
  ephemeralPublicKeyPem: z.string().min(20),
  salt: z.string().min(4),
  iv: z.string().min(4),
  authTag: z.string().min(4),
  ciphertext: z.string().min(1),
  aadContext: z.string().min(3),
});

export const unsealPackageSchema = z.object({
  envelope: sealedEnvelopeSchema,
  expectedAadContext: z.string().trim().min(3).max(200).optional(),
});
