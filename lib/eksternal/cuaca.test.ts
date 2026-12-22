import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilCuaca } from "./cuaca";

describe("ambilCuaca (lib/eksternal/cuaca.ts)", () => {
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mengembalikan suhu dan waktu ketika respons API valid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          current: {
            time: "2026-12-22T17:00",
            temperature_2m: 28.5,
          },
        }),
      })
    );

    const hasil = await ambilCuaca(-6.23, 106.78);

    expect(hasil).toEqual({
      suhuC: 28.5,
      waktu: "2026-12-22T17:00",
    });
  });

  it("mengembalikan null ketika status HTTP bukan 2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
      })
    );

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith("cuaca: status", 503);
  });

  it("mengembalikan null ketika skema JSON respons tidak sesuai", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ current: { temperature_2m: "panas" } }),
      })
    );

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith("cuaca: format respons berubah");
  });

  it("mengembalikan null ketika fetch gagal (timeout atau jaringan)", async () => {
    const err = new Error("Aborted");
    err.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(err));

    const hasil = await ambilCuaca();

    expect(hasil).toBeNull();
    expect(errorSpy).toHaveBeenCalledWith("cuaca: gagal", "TimeoutError");
  });
});
