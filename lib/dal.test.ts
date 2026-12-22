import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetSession, mockHeaders, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockHeaders: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", () => ({
  cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
}));
vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));
vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

import { ambilSesi, sesiWajib } from "./dal";

describe("DAL sesi (lib/dal.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(new Headers());
  });

  it("ambilSesi mengembalikan null ketika tidak ada sesi", async () => {
    mockGetSession.mockResolvedValue(null);

    const hasil = await ambilSesi();

    expect(hasil).toBeNull();
  });

  it("ambilSesi memetakan role non-ADMIN menjadi peran PENGGUNA", async () => {
    const sesiMock = {
      user: { id: "usr-1", name: "Pengguna", email: "p1@uji.local", role: "EXPORTER" },
      session: { id: "sesi-1" },
    };
    mockGetSession.mockResolvedValue(sesiMock);

    const hasil = await ambilSesi();

    expect(hasil?.pengguna).toEqual({ id: "usr-1", peran: "PENGGUNA" });
    expect(hasil?.user.id).toBe("usr-1");
  });

  it("ambilSesi memetakan role ADMIN menjadi peran ADMIN", async () => {
    const sesiMock = {
      user: { id: "usr-adm", name: "Admin", email: "admin@uji.local", role: "ADMIN" },
      session: { id: "sesi-2" },
    };
    mockGetSession.mockResolvedValue(sesiMock);

    const hasil = await ambilSesi();

    expect(hasil?.pengguna).toEqual({ id: "usr-adm", peran: "ADMIN" });
  });

  it("sesiWajib memanggil redirect('/masuk') ketika tidak ada sesi", async () => {
    mockGetSession.mockResolvedValue(null);
    mockRedirect.mockImplementation(() => {
      throw new Error("NEXT_REDIRECT");
    });

    await expect(sesiWajib()).rejects.toThrow("NEXT_REDIRECT");
    expect(mockRedirect).toHaveBeenCalledWith("/masuk");
  });

  it("sesiWajib mengembalikan sesi ketika pengguna sudah masuk", async () => {
    const sesiMock = {
      user: { id: "usr-1", name: "Pengguna", email: "p1@uji.local", role: "EXPORTER" },
      session: { id: "sesi-1" },
    };
    mockGetSession.mockResolvedValue(sesiMock);

    const hasil = await sesiWajib();

    expect(hasil.pengguna).toEqual({ id: "usr-1", peran: "PENGGUNA" });
    expect(mockRedirect).toHaveBeenCalledTimes(0);
  });
});
