// tests/crypto/key-management-hybrid.test.ts
// Pengujian Bagian B: Manajemen Kunci (Generate, Wrapped Storage, Rotate, Revoke)
// & Enkripsi Hibrida Paket Ekspor (X25519 + HKDF-SHA256 + AES-256-GCM)

import { vi, describe, it, expect, beforeEach, afterAll } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { NextRequest } from "next/server";
import db from "@/src/lib/db";
import { GET as KEYS_GET, POST as KEYS_POST } from "@/app/api/v1/keys/route";
import { POST as KEY_ROTATE } from "@/app/api/v1/keys/[keyId]/rotate/route";
import { POST as KEY_REVOKE } from "@/app/api/v1/keys/[keyId]/revoke/route";
import { POST as PACKAGE_SEAL } from "@/app/api/v1/packages/seal/route";
import { POST as PACKAGE_UNSEAL } from "@/app/api/v1/packages/unseal/route";
import { createSessionToken } from "@/src/lib/auth/session";
import { hashPassword } from "@/src/lib/auth/password";

let exporterToken = "";
let buyerToken = "";
let adminToken = "";

function makeReq(url: string, method: string, token: string, body?: unknown) {
  return new NextRequest(new URL(url), {
    method,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  } as never);
}

describe("Bagian B — Manajemen Kunci & Enkripsi Hibrida Paket Ekspor", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await db.document.deleteMany();
    await db.cryptoKey.deleteMany();
    await db.user.deleteMany();

    const exporter = await db.user.create({
      data: {
        name: "Eksportir Sintetis",
        email: "eksportir.key@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "EXPORTER",
      },
    });
    const buyer = await db.user.create({
      data: {
        name: "Pembeli Mitra Sintetis",
        email: "buyer.key@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "EXPORTER",
      },
    });
    const admin = await db.user.create({
      data: {
        name: "Admin Keamanan",
        email: "admin.key@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "ADMIN",
      },
    });

    exporterToken = createSessionToken({
      id: exporter.id,
      email: exporter.email,
      name: exporter.name,
      role: "EXPORTER",
    });
    buyerToken = createSessionToken({
      id: buyer.id,
      email: buyer.email,
      name: buyer.name,
      role: "EXPORTER",
    });
    adminToken = createSessionToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: "ADMIN",
    });
  });

  afterAll(async () => {
    await db.document.deleteMany();
    await db.cryptoKey.deleteMany();
    await db.user.deleteMany();
    await db.$disconnect();
  });

  it("Uji Fitur 1 (Positif): Pembangkitan & penyimpanan kunci terbungkus AES-256-GCM tanpa membocorkan private key ke API", async () => {
    const createRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", buyerToken, {
        purpose: "KEY_EXCHANGE",
        expiresInDays: 30,
      })
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()).data;

    expect(created.algorithm).toBe("X25519");
    expect(created.status).toBe("ACTIVE");
    expect(created.publicKeyPem).toContain("BEGIN PUBLIC KEY");
    expect(created.wrappedPrivateKey).toBeUndefined();

    // Verifikasi penyimpanan di DB: private key terbungkus format "iv:tag:ciphertext", bukan plaintext PEM
    const dbRecord = await db.cryptoKey.findUniqueOrThrow({
      where: { keyId: created.keyId },
    });
    expect(dbRecord.wrappedPrivateKey).not.toContain("PRIVATE KEY");
    expect(dbRecord.wrappedPrivateKey.split(":").length).toBe(3);

    const listRes = await KEYS_GET(
      makeReq("http://localhost:3000/api/v1/keys", "GET", exporterToken)
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.data[0].wrappedPrivateKey).toBeUndefined();
  });

  it("Uji Fitur 2 (Positif): Enkripsi hibrida (X25519 + HKDF-SHA256 + AES-256-GCM) & dekripsi paket ekspor rahasia berhasil", async () => {
    const keyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", buyerToken, {
        purpose: "KEY_EXCHANGE",
      })
    );
    const buyerKey = (await keyRes.json()).data;

    const secretContractNote =
      "Harga FOB USD 8.45/kg | Kontainer #SYNTH-882 | Pelabuhan Belawan";
    const sealRes = await PACKAGE_SEAL(
      makeReq("http://localhost:3000/api/v1/packages/seal", "POST", exporterToken, {
        recipientKeyId: buyerKey.keyId,
        plaintext: secretContractNote,
        aadContext: "doc:lot-gayo-01:buyer-mitra",
      })
    );
    expect(sealRes.status).toBe(200);
    const envelope = (await sealRes.json()).data;
    expect(envelope.algorithm).toBe("X25519-HKDF-SHA256-AES-256-GCM");
    expect(envelope.ciphertext).not.toContain("Belawan");

    const unsealRes = await PACKAGE_UNSEAL(
      makeReq("http://localhost:3000/api/v1/packages/unseal", "POST", buyerToken, {
        envelope,
        expectedAadContext: "doc:lot-gayo-01:buyer-mitra",
      })
    );
    expect(unsealRes.status).toBe(200);
    const unsealed = (await unsealRes.json()).data;
    expect(unsealed.plaintext).toBe(secretContractNote);
  });

  it("Uji Fitur 3 (Positif): Rotasi kunci mengubah kunci lama menjadi ROTATED dan menerbitkan kunci ACTIVE versi berikutnya", async () => {
    const keyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", adminToken, {
        purpose: "SIGNING",
      })
    );
    const key1 = (await keyRes.json()).data;

    const rotateRes = await KEY_ROTATE(
      makeReq(
        `http://localhost:3000/api/v1/keys/${key1.keyId}/rotate`,
        "POST",
        adminToken
      ),
      { params: Promise.resolve({ keyId: key1.keyId }) }
    );
    expect(rotateRes.status).toBe(200);
    const rotated = (await rotateRes.json()).data;
    expect(rotated.previousKey.status).toBe("ROTATED");
    expect(rotated.newKey.status).toBe("ACTIVE");
    expect(rotated.newKey.version).toBe(key1.version + 1);
  });

  it("Uji Fitur 4 (Negatif): Pencabutan kunci (REVOKED) memblokir enkripsi baru maupun dekripsi paket lama", async () => {
    const keyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", buyerToken, {
        purpose: "KEY_EXCHANGE",
      })
    );
    const buyerKey = (await keyRes.json()).data;

    const sealRes = await PACKAGE_SEAL(
      makeReq("http://localhost:3000/api/v1/packages/seal", "POST", exporterToken, {
        recipientKeyId: buyerKey.keyId,
        plaintext: "Rahasia Negosiasi Harga",
        aadContext: "doc:lot-02",
      })
    );
    const envelope = (await sealRes.json()).data;

    const revokeRes = await KEY_REVOKE(
      makeReq(
        `http://localhost:3000/api/v1/keys/${buyerKey.keyId}/revoke`,
        "POST",
        buyerToken,
        { reason: "Perangkat penerima hilang" }
      ),
      { params: Promise.resolve({ keyId: buyerKey.keyId }) }
    );
    expect(revokeRes.status).toBe(200);
    expect((await revokeRes.json()).data.status).toBe("REVOKED");

    // Enkripsi baru dengan kunci dicabut ditolak
    const sealAgainRes = await PACKAGE_SEAL(
      makeReq("http://localhost:3000/api/v1/packages/seal", "POST", exporterToken, {
        recipientKeyId: buyerKey.keyId,
        plaintext: "Data Baru",
        aadContext: "doc:lot-02",
      })
    );
    expect(sealAgainRes.status).toBe(400);

    // Dekripsi paket dengan kunci dicabut ditolak
    const unsealRes = await PACKAGE_UNSEAL(
      makeReq("http://localhost:3000/api/v1/packages/unseal", "POST", buyerToken, {
        envelope,
      })
    );
    expect(unsealRes.status).toBe(400);
  });

  it("Uji Fitur 5 (Negatif): Dekripsi paket ditolak (422) jika ciphertext dimanipulasi atau AAD tidak cocok", async () => {
    const keyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", buyerToken, {
        purpose: "KEY_EXCHANGE",
      })
    );
    const buyerKey = (await keyRes.json()).data;

    const sealRes = await PACKAGE_SEAL(
      makeReq("http://localhost:3000/api/v1/packages/seal", "POST", exporterToken, {
        recipientKeyId: buyerKey.keyId,
        plaintext: "Dokumen Kontrak Rahasia",
        aadContext: "doc:kontrak-asli",
      })
    );
    const envelope = (await sealRes.json()).data;

    // Kasus A: AAD mismatch
    const badAadRes = await PACKAGE_UNSEAL(
      makeReq("http://localhost:3000/api/v1/packages/unseal", "POST", buyerToken, {
        envelope,
        expectedAadContext: "doc:kontrak-palsu",
      })
    );
    expect(badAadRes.status).toBe(422);

    // Kasus B: Tampering ciphertext
    const ctBuf = Buffer.from(envelope.ciphertext, "base64");
    ctBuf[0] = ctBuf[0] ^ 0xff;
    const tamperedEnvelope = {
      ...envelope,
      ciphertext: ctBuf.toString("base64"),
    };
    const tamperedRes = await PACKAGE_UNSEAL(
      makeReq("http://localhost:3000/api/v1/packages/unseal", "POST", buyerToken, {
        envelope: tamperedEnvelope,
      })
    );
    expect(tamperedRes.status).toBe(422);
  });

  it("Uji Fitur 6 (Negatif): RBAC menolak EXPORTER membangkitkan kunci SIGNING dan menolak pengguna lain membuka segel", async () => {
    const forbiddenKeyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", exporterToken, {
        purpose: "SIGNING",
      })
    );
    expect(forbiddenKeyRes.status).toBe(403);

    const buyerKeyRes = await KEYS_POST(
      makeReq("http://localhost:3000/api/v1/keys", "POST", buyerToken, {
        purpose: "KEY_EXCHANGE",
      })
    );
    const buyerKey = (await buyerKeyRes.json()).data;

    const sealRes = await PACKAGE_SEAL(
      makeReq("http://localhost:3000/api/v1/packages/seal", "POST", exporterToken, {
        recipientKeyId: buyerKey.keyId,
        plaintext: "Rahasia Pembeli",
        aadContext: "doc:private",
      })
    );
    const envelope = (await sealRes.json()).data;

    // Eksportir mencoba membuka segel yang ditujukan untuk pembeli -> 403
    const forbiddenUnseal = await PACKAGE_UNSEAL(
      makeReq("http://localhost:3000/api/v1/packages/unseal", "POST", exporterToken, {
        envelope,
      })
    );
    expect(forbiddenUnseal.status).toBe(403);
  });
});
