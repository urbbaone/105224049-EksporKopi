import { describe, expect, it } from "vitest";
import { skemaBuatItem, skemaUnggah } from "./schema";

const DATA_ITEM_SAH = {
  title: "Sertifikat Kopi Gayo",
  type: "Certificate",
  origin: "Aceh Gayo",
  grade: "Grade 1",
  notes: "Ekspor kuartal pertama",
};

describe("skemaBuatItem (z.strictObject + trim sebelum min)", () => {
  it.each([
    {
      kasus: "data sah lengkap",
      input: DATA_ITEM_SAH,
      sah: true,
    },
    {
      kasus: "data sah dengan spasi di tepi judul tetap valid setelah trim",
      input: { ...DATA_ITEM_SAH, title: "  Kopi Toraja  " },
      sah: true,
    },
    {
      kasus: "nilai batas bawah tepat 3 karakter pada judul dan asal daerah",
      input: { ...DATA_ITEM_SAH, title: "ABC", origin: "Ace" },
      sah: true,
    },
    {
      kasus: "nilai batas di bawah minimum (judul 2 karakter) ditolak",
      input: { ...DATA_ITEM_SAH, title: "AB" },
      sah: false,
    },
    {
      kasus: "judul 2 karakter ditambah spasi (setelah trim tinggal 2) ditolak",
      input: { ...DATA_ITEM_SAH, title: "  AB  " },
      sah: false,
    },
    {
      kasus: "judul hanya berisi spasi ditolak",
      input: { ...DATA_ITEM_SAH, title: "     " },
      sah: false,
    },
    {
      kasus: "kategori / jenis dokumen di luar pilihan ditolak",
      input: { ...DATA_ITEM_SAH, type: "DokumenRahasia" },
      sah: false,
    },
    {
      kasus: "grade kopi di luar pilihan ditolak",
      input: { ...DATA_ITEM_SAH, grade: "Grade 99" },
      sah: false,
    },
    {
      kasus: "field tambahan pemilikId ditolak oleh z.strictObject",
      input: { ...DATA_ITEM_SAH, pemilikId: "penyerang-999" },
      sah: false,
    },
  ])("$kasus", ({ input, sah }) => {
    const hasil = skemaBuatItem.safeParse(input);
    expect(hasil.success).toBe(sah);
  });

  it("menormalisasi spasi tepi pada field teks saat validasi berhasil", () => {
    const hasil = skemaBuatItem.safeParse({
      ...DATA_ITEM_SAH,
      title: "  Sertifikat Mandheling  ",
      origin: "  Sumatera Utara  ",
      notes: "  Catatan bersih  ",
    });

    expect(hasil.success).toBe(true);
    if (hasil.success) {
      expect(hasil.data).toEqual({
        title: "Sertifikat Mandheling",
        type: "Certificate",
        origin: "Sumatera Utara",
        grade: "Grade 1",
        notes: "Catatan bersih",
      });
    }
  });
});

describe("skemaUnggah (z.strictObject)", () => {
  it("menolak field tambahan pemilikId", () => {
    const hasil = skemaUnggah.safeParse({
      judul: "Gayo Arabica Grade 1 Certificate",
      jenisDokumen: "Certificate",
      asalDaerah: "Aceh Gayo",
      gradKopi: "Grade 1",
      pengunggah: "Staf Ekspor",
      tanggalDokumen: "2026-12-22",
      konfirmasiKeabsahan: true,
      pemilikId: "penyerang-999",
    });

    expect(hasil.success).toBe(false);
  });
});
