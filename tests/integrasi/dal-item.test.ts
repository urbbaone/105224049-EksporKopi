import { beforeEach, describe, expect, it } from "vitest";
import prisma from "@/src/lib/db";
import {
  ambilItemMilik,
  daftarItemMilik,
  hapusItemMilik,
} from "@/lib/layanan/item";
import { bersihkanDb, buatAkunUji, buatItemUji, type AkunUji } from "../fixture";

describe("Integrasi DAL item (lib/layanan/item.ts) pada basis data uji", () => {
  let pengguna1: AkunUji;
  let pengguna2: AkunUji;
  let admin: AkunUji;

  beforeEach(async () => {
    await bersihkanDb();
    pengguna1 = await buatAkunUji({
      nama: "Pengguna Uji Satu",
      email: "pengguna1@uji.local",
      peran: "PENGGUNA",
    });
    pengguna2 = await buatAkunUji({
      nama: "Pengguna Uji Dua",
      email: "pengguna2@uji.local",
      peran: "PENGGUNA",
    });
    admin = await buatAkunUji({
      nama: "Admin Uji",
      email: "admin@uji.local",
      peran: "ADMIN",
    });
  });

  it("daftarItemMilik hanya mengembalikan item milik pemanggil", async () => {
    const itemP1 = await buatItemUji(pengguna1.pengguna, {
      title: "Sertifikat Gayo P1",
    });
    await buatItemUji(pengguna2.pengguna, {
      title: "Sertifikat Toraja P2",
    });

    const daftarP1 = await daftarItemMilik(pengguna1.pengguna);

    expect(daftarP1.map((d) => d.id)).toEqual([itemP1.id]);
    expect(daftarP1[0]?.pemilikId).toBe(pengguna1.id);
  });

  it("daftarItemMilik untuk ADMIN mengembalikan semua item lintas pengguna", async () => {
    const itemP1 = await buatItemUji(pengguna1.pengguna, {
      title: "Sertifikat Gayo P1",
    });
    const itemP2 = await buatItemUji(pengguna2.pengguna, {
      title: "Sertifikat Toraja P2",
    });

    const daftarAdmin = await daftarItemMilik(admin.pengguna);

    expect(daftarAdmin.map((d) => d.id).sort()).toEqual(
      [itemP1.id, itemP2.id].sort()
    );
  });

  it("ambilItemMilik mengembalikan item saat diakses oleh pemiliknya sendiri", async () => {
    const itemP1 = await buatItemUji(pengguna1.pengguna, {
      title: "Invoice Kopi P1",
      type: "Invoice",
    });

    const ditemukan = await ambilItemMilik(pengguna1.pengguna, itemP1.id);

    expect(ditemukan?.id).toBe(itemP1.id);
    expect(ditemukan?.title).toBe("Invoice Kopi P1");
    expect(ditemukan?.pemilikId).toBe(pengguna1.id);
  });

  it("ambilItemMilik menghasilkan null saat pengguna lain mencoba mengambil item bukan miliknya", async () => {
    const itemP2 = await buatItemUji(pengguna2.pengguna, {
      title: "Dokumen Rahasia P2",
    });

    const hasil = await ambilItemMilik(pengguna1.pengguna, itemP2.id);

    expect(hasil).toBeNull();
  });

  it("hapusItemMilik terhadap item milik orang lain tidak menghapus apa pun", async () => {
    const itemP2 = await buatItemUji(pengguna2.pengguna, {
      title: "Dokumen Penting P2",
    });

    const hasilHapus = await hapusItemMilik(pengguna1.pengguna, itemP2.id);

    expect(hasilHapus).toEqual({ count: 0 });
    const masihAda = await prisma.document.findUnique({
      where: { id: itemP2.id },
    });
    expect(masihAda?.id).toBe(itemP2.id);
  });

  it("hapusItemMilik menghapus item milik pemanggil sendiri", async () => {
    const itemP1 = await buatItemUji(pengguna1.pengguna, {
      title: "Dokumen Hapus P1",
    });

    const hasilHapus = await hapusItemMilik(pengguna1.pengguna, itemP1.id);

    expect(hasilHapus).toEqual({ count: 1 });
    const setelahHapus = await prisma.document.findUnique({
      where: { id: itemP1.id },
    });
    expect(setelahHapus).toBeNull();
  });
});
