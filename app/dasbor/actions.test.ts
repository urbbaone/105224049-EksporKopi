import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAmbilSesi, mockBuatItemMilik, mockHapusItemMilik, mockRevalidatePath } =
  vi.hoisted(() => ({
    mockAmbilSesi: vi.fn(),
    mockBuatItemMilik: vi.fn(),
    mockHapusItemMilik: vi.fn(),
    mockRevalidatePath: vi.fn(),
  }));

vi.mock("@/lib/dal", () => ({
  ambilSesi: mockAmbilSesi,
}));

vi.mock("@/lib/layanan/item", () => ({
  buatItemMilik: mockBuatItemMilik,
  hapusItemMilik: mockHapusItemMilik,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

import { buatItem, hapusItem } from "./actions";

function buatFormDataItem(extra?: Record<string, string>): FormData {
  const fd = new FormData();
  fd.set("title", "Sertifikat Kopi Gayo");
  fd.set("type", "Certificate");
  fd.set("origin", "Aceh Gayo");
  fd.set("grade", "Grade 1");
  fd.set("notes", "Batch ekspor");
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      fd.set(k, v);
    }
  }
  return fd;
}

describe("Server Action buatItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak permintaan tanpa sesi dan tidak memanggil DAL", async () => {
    mockAmbilSesi.mockResolvedValue(null);

    const hasil = await buatItem(null, buatFormDataItem());

    expect(hasil).toEqual({ error: "Anda harus masuk terlebih dahulu." });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(0);
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });

  it("mengambil pemilik dari sesi walaupun formulir mengirim pemilikId lain", async () => {
    const penggunaSesi = { id: "user-sesi-1", peran: "PENGGUNA" as const };
    mockAmbilSesi.mockResolvedValue({
      pengguna: penggunaSesi,
      user: { id: penggunaSesi.id, name: "Pengguna Satu", email: "p1@uji.local" },
      sesi: { session: { id: "sesi-1" } },
    });
    mockBuatItemMilik.mockResolvedValue({ id: "doc-baru-1" });

    const hasil = await buatItem(
      null,
      buatFormDataItem({ pemilikId: "penyerang-999" })
    );

    expect(hasil).toBeNull();
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(1);
    expect(mockBuatItemMilik).toHaveBeenCalledWith(penggunaSesi, {
      title: "Sertifikat Kopi Gayo",
      type: "Certificate",
      origin: "Aceh Gayo",
      grade: "Grade 1",
      notes: "Batch ekspor",
      uploader: "Pengguna Satu",
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dasbor");
  });

  it("menolak data formulir yang tidak lolos validasi Zod tanpa memanggil DAL", async () => {
    mockAmbilSesi.mockResolvedValue({
      pengguna: { id: "user-sesi-1", peran: "PENGGUNA" as const },
      user: { id: "user-sesi-1", name: "Pengguna Satu", email: "p1@uji.local" },
      sesi: { session: { id: "sesi-1" } },
    });

    const fd = buatFormDataItem();
    fd.set("title", "AB");

    const hasil = await buatItem(null, fd);

    expect(hasil).toEqual({ error: "Judul minimal 3 karakter." });
    expect(mockBuatItemMilik).toHaveBeenCalledTimes(0);
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });
});

describe("Server Action hapusItem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak penghapusan tanpa sesi dan tidak memanggil DAL", async () => {
    mockAmbilSesi.mockResolvedValue(null);
    const fd = new FormData();
    fd.set("id", "doc-1");

    const hasil = await hapusItem(null, fd);

    expect(hasil).toEqual({ error: "Anda harus masuk terlebih dahulu." });
    expect(mockHapusItemMilik).toHaveBeenCalledTimes(0);
  });

  it("mengembalikan galat bila item tidak ditemukan atau bukan milik pengguna", async () => {
    const penggunaSesi = { id: "user-sesi-1", peran: "PENGGUNA" as const };
    mockAmbilSesi.mockResolvedValue({
      pengguna: penggunaSesi,
      user: { id: penggunaSesi.id, name: "Pengguna Satu", email: "p1@uji.local" },
      sesi: { session: { id: "sesi-1" } },
    });
    mockHapusItemMilik.mockResolvedValue({ count: 0 });

    const fd = new FormData();
    fd.set("id", "doc-milik-lain");

    const hasil = await hapusItem(null, fd);

    expect(hasil).toEqual({ error: "Item tidak ditemukan." });
    expect(mockHapusItemMilik).toHaveBeenCalledWith(penggunaSesi, "doc-milik-lain");
    expect(mockRevalidatePath).toHaveBeenCalledTimes(0);
  });

  it("berhasil menghapus item milik pengguna dan merevalidasi /dasbor", async () => {
    const penggunaSesi = { id: "user-sesi-1", peran: "PENGGUNA" as const };
    mockAmbilSesi.mockResolvedValue({
      pengguna: penggunaSesi,
      user: { id: penggunaSesi.id, name: "Pengguna Satu", email: "p1@uji.local" },
      sesi: { session: { id: "sesi-1" } },
    });
    mockHapusItemMilik.mockResolvedValue({ count: 1 });

    const fd = new FormData();
    fd.set("id", "doc-milik-sendiri");

    const hasil = await hapusItem(null, fd);

    expect(hasil).toBeNull();
    expect(mockHapusItemMilik).toHaveBeenCalledWith(
      penggunaSesi,
      "doc-milik-sendiri"
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith("/dasbor");
  });
});
