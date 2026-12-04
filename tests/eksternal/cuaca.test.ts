import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";

function stubFetch(
  impl: (...args: Parameters<typeof fetch>) => ReturnType<typeof fetch>
) {
  const mockFn = vi.fn(impl);
  vi.stubGlobal("fetch", mockFn);
  return mockFn;
}

describe("lib/eksternal/cuaca - ambilCuaca()", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("respons valid mengembalikan { suhuC, waktu } dan URL berisi current=temperature_2m", async () => {
    const fetchMock = stubFetch(async () =>
      new Response(
        JSON.stringify({
          current: {
            time: "2026-10-16T15:30",
            temperature_2m: 31.2,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const hasil = await ambilCuaca();
    expect(hasil).toEqual({ suhuC: 31.2, waktu: "2026-10-16T15:30" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const dipanggilUrl = String(fetchMock.mock.calls[0][0]);
    expect(dipanggilUrl).toContain("current=temperature_2m");
  });

  it("status 503 dari layanan eksternal mengembalikan null", async () => {
    stubFetch(async () => new Response("Service Unavailable", { status: 503 }));

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });

  it("format respons berubah mengembalikan null", async () => {
    stubFetch(async () =>
      new Response(JSON.stringify({ current: { temp: "panas" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });

  it("fetch melempar TimeoutError mengembalikan null", async () => {
    stubFetch(async () => {
      throw new DOMException("habis", "TimeoutError");
    });

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });
});
