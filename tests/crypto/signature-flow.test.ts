// tests/crypto/signature-flow.test.ts
// Pengujian Bagian A: Integrasi Tanda Tangan Digital Ed25519 pada Alur Verifikasi Dokumen Ekspor
// Minimal 5 skenario uji (minimal 4 berhasil, termasuk minimal 1 uji negatif).

import { vi, describe, it, expect, beforeEach, afterAll } from "vitest";
import crypto from "node:crypto";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { NextRequest } from "next/server";
import db from "@/src/lib/db";
import { PATCH } from "@/app/api/v1/documents/[id]/route";
import { GET as VERIFY_GET } from "@/app/api/v1/documents/[id]/verify/route";
import { createSessionToken } from "@/src/lib/auth/session";
import { hashPassword } from "@/src/lib/auth/password";
import { revokeKey, rotateKey } from "@/src/lib/crypto/key-manager";
import { verifyDocumentSignature } from "@/src/lib/crypto/signature";

let exporterToken = "";
let verifierToken = "";
let seededDocId = "";

function makePatchReq(id: string, body: unknown, token: string) {
  return new NextRequest(
    new URL(`http://localhost:3000/api/v1/documents/${id}`),
    {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    } as never
  );
}

function makeVerifyReq(id: string, token: string) {
  return new NextRequest(
    new URL(`http://localhost:3000/api/v1/documents/${id}/verify`),
    {
      method: "GET",
      headers: {
        authorization: `Bearer ${token}`,
      },
    } as never
  );
}

function makeCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("Bagian A — Tanda Tangan Digital Ed25519 pada Verifikasi Dokumen Ekspor", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await db.document.deleteMany();
    await db.cryptoKey.deleteMany();
    await db.user.deleteMany();

    const exporter = await db.user.create({
      data: {
        name: "Eksportir Sintetis",
        email: "eksportir.sig@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "EXPORTER",
      },
    });
    const verifier = await db.user.create({
      data: {
        name: "Verifikator Sintetis",
        email: "verifikator.sig@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "VERIFIER",
      },
    });

    exporterToken = createSessionToken({
      id: exporter.id,
      email: exporter.email,
      name: exporter.name,
      role: "EXPORTER",
    });
    verifierToken = createSessionToken({
      id: verifier.id,
      email: verifier.email,
      name: verifier.name,
      role: "VERIFIER",
    });

    const doc = await db.document.create({
      data: {
        title: "Phytosanitary Certificate Lot Gayo-01",
        type: "Certificate",
        status: "Pending",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: exporter.name,
        notes: "Kadar air 11.5%, bebas cacat primer.",
        sizeKB: 512,
        ownerId: exporter.id,
      },
    });
    seededDocId = doc.id;
  });

  afterAll(async () => {
    await db.document.deleteMany();
    await db.cryptoKey.deleteMany();
    await db.user.deleteMany();
    await db.$disconnect();
  });

  it("Skenario 1 (Positif): Verifikasi dokumen oleh VERIFIER menandatangani payload dengan Ed25519 dan verifikasi endpoint mengembalikan VALID", async () => {
    const patchRes = await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.data.status).toBe("Verified");
    expect(patchBody.data.signatureAlgorithm).toBe("Ed25519");
    expect(patchBody.data.signature).toBeTypeOf("string");
    expect(patchBody.data.signatureKeyId).toMatch(/^key_signing_/);
    expect(patchBody.data.payloadHash).toMatch(/^[0-9a-f]{64}$/);

    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, exporterToken),
      makeCtx(seededDocId)
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(true);
    expect(verifyBody.data.reason).toBe("VALID");
    expect(verifyBody.data.algorithm).toBe("Ed25519");
  });

  it("Skenario 2 (Positif): Tanda tangan historis tetap VALID setelah kunci penandatangan dirotasi (status ROTATED)", async () => {
    const patchRes = await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );
    const patchBody = await patchRes.json();
    const keyId: string = patchBody.data.signatureKeyId;

    const rotated = await rotateKey(keyId);
    expect(rotated.previousKey.status).toBe("ROTATED");
    expect(rotated.newKey.status).toBe("ACTIVE");
    expect(rotated.newKey.version).toBe(rotated.previousKey.version + 1);

    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, exporterToken),
      makeCtx(seededDocId)
    );
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(true);
    expect(verifyBody.data.keyStatus).toBe("ROTATED");
  });

  it("Skenario 3 (Negatif): Tampering metadata dokumen setelah ditandatangani ditolak (HASH_MISMATCH)", async () => {
    await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );

    // Simulasi manipulasi data dokumen di storage tanpa otorisasi
    await db.document.update({
      where: { id: seededDocId },
      data: { grade: "Grade 3 (Manipulated)" },
    });

    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, exporterToken),
      makeCtx(seededDocId)
    );
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(false);
    expect(verifyBody.data.reason).toBe("HASH_MISMATCH");
  });

  it("Skenario 4 (Negatif): Manipulasi tanda tangan Base64 ditolak (SIGNATURE_MISMATCH)", async () => {
    await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );

    const doc = await db.document.findUniqueOrThrow({
      where: { id: seededDocId },
    });
    const sigBuf = Buffer.from(doc.signature!, "base64");
    sigBuf[0] = sigBuf[0] ^ 0xff; // Flip bit pertama signature
    await db.document.update({
      where: { id: seededDocId },
      data: { signature: sigBuf.toString("base64") },
    });

    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, verifierToken),
      makeCtx(seededDocId)
    );
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(false);
    expect(verifyBody.data.reason).toBe("SIGNATURE_MISMATCH");
  });

  it("Skenario 5 (Negatif): Verifikasi dengan kunci publik Ed25519 yang tidak cocok ditolak (SIGNATURE_MISMATCH)", async () => {
    await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );

    const doc = await db.document.findUniqueOrThrow({
      where: { id: seededDocId },
    });
    const wrongPair = crypto.generateKeyPairSync("ed25519", {
      publicKeyEncoding: { type: "spki", format: "pem" },
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
    });

    const result = await verifyDocumentSignature(doc, wrongPair.publicKey);
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("SIGNATURE_MISMATCH");
  });

  it("Skenario 6 (Negatif): Verifikasi ditolak secara fail-closed jika kunci penandatangan telah dicabut (KEY_REVOKED)", async () => {
    const patchRes = await PATCH(
      makePatchReq(seededDocId, { status: "Verified" }, verifierToken),
      makeCtx(seededDocId)
    );
    const patchBody = await patchRes.json();
    await revokeKey(patchBody.data.signatureKeyId, "Indikasi kebocoran kunci");

    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, exporterToken),
      makeCtx(seededDocId)
    );
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(false);
    expect(verifyBody.data.reason).toBe("KEY_REVOKED");
  });

  it("Skenario 7 (Negatif): Dokumen Pending yang belum ditandatangani mengembalikan UNSIGNED", async () => {
    const verifyRes = await VERIFY_GET(
      makeVerifyReq(seededDocId, exporterToken),
      makeCtx(seededDocId)
    );
    const verifyBody = await verifyRes.json();
    expect(verifyBody.data.valid).toBe(false);
    expect(verifyBody.data.reason).toBe("UNSIGNED");
  });
});
