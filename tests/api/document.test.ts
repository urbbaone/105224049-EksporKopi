import { vi, describe, it, expect, beforeEach, afterAll } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import db from "@/src/lib/db";
import { GET, POST } from "@/app/api/v1/documents/route";
import { createSessionToken } from "@/src/lib/auth/session";
import { hashPassword } from "@/src/lib/auth/password";

let authToken = "";

function makeRequest(url: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  if (!headers.has("authorization")) {
    headers.set("authorization", `Bearer ${authToken}`);
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    ...init,
    headers,
  } as never);
}

describe("API /api/v1/documents", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await db.document.deleteMany();
    await db.user.deleteMany();

    const user = await db.user.create({
      data: {
        name: "Bagas Eksportir",
        email: "bagas.api@test.local",
        passwordHash: hashPassword("TestPass123!"),
        role: "EXPORTER",
      },
    });
    authToken = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await db.document.create({
      data: {
        title: "Sertifikat Ekspor Gayo 01",
        type: "Certificate",
        status: "Pending",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Bagas",
        sizeKB: 120,
        ownerId: user.id,
      },
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("GET mengembalikan 200 beserta satu dokumen dan metadata paginasi", async () => {
    const res = await GET(makeRequest("http://localhost:3000/api/v1/documents"));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      title: "Sertifikat Ekspor Gayo 01",
      type: "Certificate",
      status: "Pending",
      origin: "Aceh Gayo",
      grade: "Grade 1",
      uploader: "Bagas",
    });
    expect(body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it.each([
    ["limit=0", "http://localhost:3000/api/v1/documents?limit=0"],
    ["limit=999", "http://localhost:3000/api/v1/documents?limit=999"],
    ["page=0", "http://localhost:3000/api/v1/documents?page=0"],
    ["status=Invalid", "http://localhost:3000/api/v1/documents?status=Invalid"],
    ["sortBy=unknown", "http://localhost:3000/api/v1/documents?sortBy=unknown"],
  ])("GET query tidak valid (%s) mengembalikan 400 Problem Details", async (_label, url) => {
    const res = await GET(makeRequest(url));
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("POST valid mengembalikan 201, header Location, dan memanggil revalidateTag", async () => {
    const res = await POST(
      makeRequest("http://localhost:3000/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Invoice Pengiriman Toraja 02",
          type: "Invoice",
          origin: "Toraja",
          grade: "Grade 1",
          uploader: "Siti",
          sizeKB: 256,
        }),
      })
    );

    expect(res.status).toBe(201);
    const location = res.headers.get("location");
    expect(location).toMatch(/^\/api\/v1\/documents\/[a-zA-Z0-9_-]+$/);

    const body = await res.json();
    expect(body.data).toMatchObject({
      title: "Invoice Pengiriman Toraja 02",
      type: "Invoice",
      status: "Pending",
      origin: "Toraja",
      grade: "Grade 1",
      uploader: "Siti",
      sizeKB: 256,
    });
    expect(location).toBe(`/api/v1/documents/${body.data.id}`);
    expect(revalidateTag).toHaveBeenCalledWith("document", "max");
  });

  it.each([
    {
      label: "JSON rusak",
      rawBody: "{json rusak",
      expectedStatus: 400,
    },
    {
      label: "body kosong",
      rawBody: "",
      expectedStatus: 400,
    },
    {
      label: "field wajib kosong (title kosong)",
      rawBody: JSON.stringify({
        title: "",
        type: "Certificate",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Bagas",
      }),
      expectedStatus: 422,
    },
    {
      label: "field wajib tidak lengkap",
      rawBody: JSON.stringify({
        title: "Dokumen Tidak Lengkap",
      }),
      expectedStatus: 422,
    },
    {
      label: "nilai enum type di luar pilihan",
      rawBody: JSON.stringify({
        title: "Dokumen Enum Salah 01",
        type: "SuratJalan",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Bagas",
      }),
      expectedStatus: 422,
    },
    {
      label: "nilai enum grade di luar pilihan",
      rawBody: JSON.stringify({
        title: "Dokumen Grade Salah 01",
        type: "Invoice",
        origin: "Aceh Gayo",
        grade: "Grade 99",
        uploader: "Bagas",
      }),
      expectedStatus: 422,
    },
  ])(
    "POST galat ($label) mengembalikan $expectedStatus application/problem+json tanpa revalidateTag",
    async ({ rawBody, expectedStatus }) => {
      const res = await POST(
        makeRequest("http://localhost:3000/api/v1/documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: rawBody,
        })
      );

      expect(res.status).toBe(expectedStatus);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  );
});
