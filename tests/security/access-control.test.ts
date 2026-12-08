import { vi, describe, it, expect, beforeEach, afterAll } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

const mockCookiesGet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookiesGet,
  })),
}));

import { NextRequest } from "next/server";
import db from "@/src/lib/db";
import { GET as listDocs, POST as createDoc } from "@/app/api/v1/documents/route";
import {
  GET as getDoc,
  PATCH as patchDoc,
  DELETE as deleteDoc,
} from "@/app/api/v1/documents/[id]/route";
import { GET as meGET } from "@/app/api/v1/auth/me/route";
import { unggahDokumen } from "@/app/[lang]/(legacy)/unggah/actions";
import { createSessionToken } from "@/src/lib/auth/session";
import { hashPassword } from "@/src/lib/auth/password";

function makeReq(url: string, init?: RequestInit, token?: string) {
  const headers = new Headers(init?.headers);
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    ...init,
    headers,
  } as never);
}

describe("Pengujian Keamanan: Autentikasi, RBAC, dan Kepemilikan Data (IDOR)", () => {
  let exporterAToken = "";
  let exporterBToken = "";
  let verifierToken = "";
  let adminToken = "";
  let docAId = "";

  beforeEach(async () => {
    vi.clearAllMocks();
    mockCookiesGet.mockReturnValue(undefined);
    await db.document.deleteMany();
    await db.user.deleteMany();

    const [expA, expB, verifier, admin] = await Promise.all([
      db.user.create({
        data: {
          name: "Eksportir A",
          email: "exp-a@sintetis.test",
          passwordHash: hashPassword("PassA1234!"),
          role: "EXPORTER",
        },
      }),
      db.user.create({
        data: {
          name: "Eksportir B",
          email: "exp-b@sintetis.test",
          passwordHash: hashPassword("PassB1234!"),
          role: "EXPORTER",
        },
      }),
      db.user.create({
        data: {
          name: "Verifier QC",
          email: "verifier@sintetis.test",
          passwordHash: hashPassword("PassV1234!"),
          role: "VERIFIER",
        },
      }),
      db.user.create({
        data: {
          name: "Admin Sistem",
          email: "admin@sintetis.test",
          passwordHash: hashPassword("PassAdmin1234!"),
          role: "ADMIN",
        },
      }),
    ]);

    exporterAToken = createSessionToken({
      id: expA.id,
      email: expA.email,
      name: expA.name,
      role: expA.role,
    });
    exporterBToken = createSessionToken({
      id: expB.id,
      email: expB.email,
      name: expB.name,
      role: expB.role,
    });
    verifierToken = createSessionToken({
      id: verifier.id,
      email: verifier.email,
      name: verifier.name,
      role: verifier.role,
    });
    adminToken = createSessionToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    const docA = await db.document.create({
      data: {
        title: "Dokumen Rahasia Eksportir A",
        type: "Certificate",
        status: "Pending",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: expA.name,
        ownerId: expA.id,
        sizeKB: 100,
      },
    });
    docAId = docA.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  describe("1. Akses Tanpa Sesi (Unauthenticated)", () => {
    it("SEC-01: GET /api/v1/documents tanpa sesi ditolak dengan 401 RFC 9457", async () => {
      const res = await listDocs(makeReq("http://localhost:3000/api/v1/documents"));
      expect(res.status).toBe(401);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
    });

    it("SEC-02: POST /api/v1/documents tanpa sesi ditolak dengan 401", async () => {
      const res = await createDoc(
        makeReq("http://localhost:3000/api/v1/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "Dokumen Tanpa Sesi",
            type: "Invoice",
            origin: "Toraja",
            grade: "Grade 1",
            uploader: "Anon",
          }),
        })
      );
      expect(res.status).toBe(401);
    });

    it("SEC-03: GET /api/v1/auth/me tanpa sesi ditolak dengan 401", async () => {
      const res = await meGET(makeReq("http://localhost:3000/api/v1/auth/me"));
      expect(res.status).toBe(401);
    });

    it("SEC-04: Server Action unggahDokumen tanpa sesi ditolak dengan pesan autentikasi", async () => {
      const formData = new FormData();
      formData.set("judul", "Dokumen Tanpa Login 01");
      formData.set("jenisDokumen", "Certificate");
      formData.set("asalDaerah", "Aceh Gayo");
      formData.set("gradKopi", "Grade 1");
      formData.set("pengunggah", "Anonim");
      formData.set("tanggalDokumen", "2026-12-01");
      formData.set("konfirmasiKeabsahan", "on");

      const result = await unggahDokumen(null, formData);
      expect(result.sukses).toBe(false);
      expect(result.pesan).toContain("Autentikasi diperlukan");
    });
  });

  describe("2. Kontrol Kepemilikan Data (IDOR Prevention)", () => {
    it("SEC-05: EXPORTER B tidak melihat dokumen milik EXPORTER A pada GET /api/v1/documents", async () => {
      const res = await listDocs(
        makeReq("http://localhost:3000/api/v1/documents", undefined, exporterBToken)
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(0);
    });

    it("SEC-06: EXPORTER B ditolak (403) saat GET detail dokumen milik EXPORTER A", async () => {
      const res = await getDoc(
        makeReq(`http://localhost:3000/api/v1/documents/${docAId}`, undefined, exporterBToken),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(res.status).toBe(403);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
    });

    it("SEC-07: EXPORTER B ditolak (403) saat PATCH dokumen milik EXPORTER A", async () => {
      const res = await patchDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Diubah Pihak Lain" }),
          },
          exporterBToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(res.status).toBe(403);
    });

    it("SEC-08: EXPORTER B ditolak (403) saat DELETE dokumen milik EXPORTER A", async () => {
      const res = await deleteDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          { method: "DELETE" },
          exporterBToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(res.status).toBe(403);
    });
  });

  describe("3. Otorisasi Berbasis Peran (RBAC)", () => {
    it("SEC-09: EXPORTER A ditolak (403) saat mencoba memverifikasi (mengubah status) dokumennya sendiri", async () => {
      const res = await patchDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Verified" }),
          },
          exporterAToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(res.status).toBe(403);
    });

    it("SEC-10: VERIFIER dapat memverifikasi dokumen (200), namun ditolak (403) saat DELETE dokumen", async () => {
      const patchRes = await patchDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Verified" }),
          },
          verifierToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(patchRes.status).toBe(200);

      const delRes = await deleteDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          { method: "DELETE" },
          verifierToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(delRes.status).toBe(403);
    });

    it("SEC-11: ADMIN dapat mengakses dan menghapus dokumen (204)", async () => {
      const delRes = await deleteDoc(
        makeReq(
          `http://localhost:3000/api/v1/documents/${docAId}`,
          { method: "DELETE" },
          adminToken
        ),
        { params: Promise.resolve({ id: docAId }) }
      );
      expect(delRes.status).toBe(204);
    });
  });
});
