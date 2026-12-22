import { describe, expect, it } from "vitest";
import {
  boleh,
  cakupanItem,
  type Izin,
  type Pengguna,
  type Peran,
} from "./otorisasi";

describe("Matriks akses boleh()", () => {
  const matriks: Array<{ peran: Peran; izin: Izin; diharapkan: boolean }> = [
    { peran: "PENGGUNA", izin: "item:buat", diharapkan: true },
    { peran: "PENGGUNA", izin: "item:kelola-semua", diharapkan: false },
    { peran: "PENGGUNA", izin: "pengguna:lihat", diharapkan: false },
    { peran: "PENGGUNA", izin: "pengguna:ubah-peran", diharapkan: false },
    { peran: "ADMIN", izin: "item:buat", diharapkan: true },
    { peran: "ADMIN", izin: "item:kelola-semua", diharapkan: true },
    { peran: "ADMIN", izin: "pengguna:lihat", diharapkan: true },
    { peran: "ADMIN", izin: "pengguna:ubah-peran", diharapkan: true },
  ];

  it.each(matriks)(
    "peran $peran untuk izin $izin menghasilkan $diharapkan",
    ({ peran, izin, diharapkan }) => {
      const pengguna: Pengguna = { id: `usr-${peran.toLowerCase()}`, peran };
      expect(boleh(pengguna, izin)).toBe(diharapkan);
    }
  );
});

describe("cakupanItem()", () => {
  it("membatasi cakupan ke pemilikId untuk peran PENGGUNA", () => {
    const pengguna: Pengguna = { id: "usr-pengguna-1", peran: "PENGGUNA" };
    expect(cakupanItem(pengguna)).toEqual({ pemilikId: "usr-pengguna-1" });
  });

  it("mengembalikan cakupan kosong (semua item) untuk peran ADMIN", () => {
    const admin: Pengguna = { id: "usr-admin-1", peran: "ADMIN" };
    expect(cakupanItem(admin)).toEqual({});
  });
});
