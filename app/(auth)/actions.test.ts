import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockHeaders, mockRedirect, mockSignUpEmail, mockSignInEmail, mockSignOut, mockIsAPIError } =
  vi.hoisted(() => ({
    mockHeaders: vi.fn(),
    mockRedirect: vi.fn(),
    mockSignUpEmail: vi.fn(),
    mockSignInEmail: vi.fn(),
    mockSignOut: vi.fn(),
    mockIsAPIError: vi.fn(),
  }));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

vi.mock("better-auth/api", () => ({
  isAPIError: mockIsAPIError,
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      signUpEmail: mockSignUpEmail,
      signInEmail: mockSignInEmail,
      signOut: mockSignOut,
    },
  },
}));

import { daftar, keluar, masuk } from "./actions";

describe("Server Actions autentikasi (app/(auth)/actions.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(new Headers());
    mockIsAPIError.mockReturnValue(false);
  });

  describe("daftar", () => {
    it("menolak data tidak valid tanpa memanggil Better Auth", async () => {
      const fd = new FormData();
      fd.set("name", "A");
      fd.set("email", "bukan-email");
      fd.set("password", "123");

      const hasil = await daftar(null, fd);

      expect(hasil).toEqual({ error: "Nama minimal 2 karakter." });
      expect(mockSignUpEmail).toHaveBeenCalledTimes(0);
    });

    it("mengembalikan pesan galat APIError saat pendaftaran gagal", async () => {
      mockIsAPIError.mockReturnValue(true);
      mockSignUpEmail.mockRejectedValue({ message: "Email sudah terdaftar." });

      const fd = new FormData();
      fd.set("name", "Pengguna Baru");
      fd.set("email", "baru@uji.local");
      fd.set("password", "SandiAman123!");

      const hasil = await daftar(null, fd);

      expect(hasil).toEqual({ error: "Email sudah terdaftar." });
    });

    it("mengembalikan galat umum saat terjadi exception non-APIError", async () => {
      mockSignUpEmail.mockRejectedValue(new Error("DB offline"));

      const fd = new FormData();
      fd.set("name", "Pengguna Baru");
      fd.set("email", "baru@uji.local");
      fd.set("password", "SandiAman123!");

      const hasil = await daftar(null, fd);

      expect(hasil).toEqual({ error: "Terjadi kesalahan saat mendaftar." });
    });

    it("mengarahkan ke /dasbor ketika pendaftaran berhasil", async () => {
      mockSignUpEmail.mockResolvedValue({ user: { id: "u1" } });

      const fd = new FormData();
      fd.set("name", "Pengguna Baru");
      fd.set("email", "baru@uji.local");
      fd.set("password", "SandiAman123!");

      await daftar(null, fd);

      expect(mockSignUpEmail).toHaveBeenCalledTimes(1);
      expect(mockRedirect).toHaveBeenCalledWith("/dasbor");
    });
  });

  describe("masuk", () => {
    it("menolak input tidak valid tanpa memanggil Better Auth", async () => {
      const fd = new FormData();
      fd.set("email", "invalid");
      fd.set("password", "123");

      const hasil = await masuk(null, fd);

      expect(hasil).toEqual({ error: "Email atau kata sandi salah." });
      expect(mockSignInEmail).toHaveBeenCalledTimes(0);
    });

    it("mengembalikan galat generik saat APIError kredensial salah", async () => {
      mockIsAPIError.mockReturnValue(true);
      mockSignInEmail.mockRejectedValue({ message: "Invalid credentials" });

      const fd = new FormData();
      fd.set("email", "p1@uji.local");
      fd.set("password", "SalahBanget123");

      const hasil = await masuk(null, fd);

      expect(hasil).toEqual({ error: "Email atau kata sandi salah." });
    });

    it("mengembalikan galat umum saat terjadi exception non-APIError", async () => {
      mockSignInEmail.mockRejectedValue(new Error("Network error"));

      const fd = new FormData();
      fd.set("email", "p1@uji.local");
      fd.set("password", "SandiBenar123!");

      const hasil = await masuk(null, fd);

      expect(hasil).toEqual({ error: "Terjadi kesalahan saat masuk." });
    });

    it("mengarahkan ke /dasbor ketika masuk berhasil", async () => {
      mockSignInEmail.mockResolvedValue({ user: { id: "u1" } });

      const fd = new FormData();
      fd.set("email", "p1@uji.local");
      fd.set("password", "SandiBenar123!");

      await masuk(null, fd);

      expect(mockSignInEmail).toHaveBeenCalledTimes(1);
      expect(mockRedirect).toHaveBeenCalledWith("/dasbor");
    });
  });

  describe("keluar", () => {
    it("memanggil signOut dan mengarahkan ke /masuk", async () => {
      mockSignOut.mockResolvedValue(undefined);

      await keluar();

      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(mockRedirect).toHaveBeenCalledWith("/masuk");
    });
  });
});
