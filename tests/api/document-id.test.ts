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
import { GET, PATCH, DELETE } from "@/app/api/v1/documents/[id]/route";

function makeRequest(id: string, init?: RequestInit) {
  return new NextRequest(
    new URL(`http://localhost:3000/api/v1/documents/${id}`),
    init as never
  );
}

function makeCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API /api/v1/documents/[id]", () => {
  let seededId: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    await db.document.deleteMany();
    const created = await db.document.create({
      data: {
        title: "Phytosanitary Kintamani 01",
        type: "Phytosanitary",
        status: "Pending",
        origin: "Bali Kintamani",
        grade: "Grade 1",
        uploader: "Bagas",
        sizeKB: 90,
      },
    });
    seededId = created.id;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("GET mengembalikan 200 saat ID ditemukan", async () => {
    const res = await GET(makeRequest(seededId), makeCtx(seededId));
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.data).toMatchObject({
      id: seededId,
      title: "Phytosanitary Kintamani 01",
      type: "Phytosanitary",
      origin: "Bali Kintamani",
    });
  });

  it("GET mengembalikan 404 saat ID tidak ditemukan", async () => {
    const res = await GET(
      makeRequest("tidak_ada_123"),
      makeCtx("tidak_ada_123")
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("GET mengembalikan 400 saat format ID tidak valid", async () => {
    const res = await GET(makeRequest("id!tidak$valid"), makeCtx("id!tidak$valid"));
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("PATCH valid mengembalikan 200, memperbarui data, dan memanggil revalidateTag", async () => {
    const res = await PATCH(
      makeRequest(seededId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Verified",
          notes: "Lolos pemeriksaan karantina",
        }),
      }),
      makeCtx(seededId)
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toMatchObject({
      id: seededId,
      status: "Verified",
      notes: "Lolos pemeriksaan karantina",
    });
    expect(revalidateTag).toHaveBeenCalledWith("document", "max");
  });

  it("PATCH dengan body kosong ({}) mengembalikan 422 tanpa revalidateTag", async () => {
    const res = await PATCH(
      makeRequest(seededId, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      makeCtx(seededId)
    );

    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("PATCH pada ID yang tidak ada mengembalikan 404 tanpa revalidateTag", async () => {
    const res = await PATCH(
      makeRequest("tidak_ada_123", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Verified" }),
      }),
      makeCtx("tidak_ada_123")
    );

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE mengembalikan 204 tanpa body, memanggil revalidateTag, lalu GET mengembalikan 404", async () => {
    const delRes = await DELETE(
      makeRequest(seededId, { method: "DELETE" }),
      makeCtx(seededId)
    );
    expect(delRes.status).toBe(204);
    expect(await delRes.text()).toBe("");
    expect(revalidateTag).toHaveBeenCalledWith("document", "max");

    const getRes = await GET(makeRequest(seededId), makeCtx(seededId));
    expect(getRes.status).toBe(404);
    expect(getRes.headers.get("content-type")).toContain("application/problem+json");
  });

  it("DELETE pada ID yang tidak ada mengembalikan 404 tanpa revalidateTag", async () => {
    const res = await DELETE(
      makeRequest("tidak_ada_123", { method: "DELETE" }),
      makeCtx("tidak_ada_123")
    );

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
