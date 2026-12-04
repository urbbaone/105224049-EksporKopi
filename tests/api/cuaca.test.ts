import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("@/lib/eksternal/cuaca", () => ({
  ambilCuaca: vi.fn(),
}));

import { NextRequest } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { GET } from "@/app/api/v1/cuaca/route";

function makeRequest() {
  return new NextRequest(new URL("http://localhost:3000/api/v1/cuaca"));
}

describe("API /api/v1/cuaca", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET mengembalikan 200 dengan Cache-Control no-store dan body sesuai nilai tiruan", async () => {
    const tiruan = { suhuC: 31.2, waktu: "2026-10-16T15:30" };
    vi.mocked(ambilCuaca).mockResolvedValueOnce(tiruan);

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual(tiruan);
  });

  it("GET mengembalikan 503 dengan Content-Type application/problem+json saat ambilCuaca null", async () => {
    vi.mocked(ambilCuaca).mockResolvedValueOnce(null);

    const res = await GET(makeRequest());
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const body = await res.json();
    expect(body).toMatchObject({
      status: 503,
      title: "Service Unavailable",
    });
  });
});
