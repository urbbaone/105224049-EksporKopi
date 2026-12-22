import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetCurrentUser, mockFindFirst, mockCreate, mockRevalidateTag } =
  vi.hoisted(() => ({
    mockGetCurrentUser: vi.fn(),
    mockFindFirst: vi.fn(),
    mockCreate: vi.fn(),
    mockRevalidateTag: vi.fn(),
  }));

vi.mock("next/cache", () => ({
  revalidateTag: mockRevalidateTag,
}));

vi.mock("@/src/lib/auth/session", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock("@/src/lib/db", () => ({
  default: {
    document: {
      findFirst: mockFindFirst,
      create: mockCreate,
    },
  },
}));

import { unggahDokumen } from "./actions";

function buatFormUnggahSah(): FormData {
  const fd = new FormData();
  fd.set("judul", "Sertifikat Kopi Gayo Grade 1");
  fd.set("jenisDokumen", "Certificate");
  fd.set("asalDaerah", "Aceh Gayo");
  fd.set("gradKopi", "Grade 1");
  fd.set("pengunggah", "Staf Ekspor");
  fd.set("tanggalDokumen", "2026-12-22");
  fd.set("catatan", "Dokumen siap verifikasi");
  fd.set("konfirmasiKeabsahan", "on");
  return fd;
}

describe("Server Action unggahDokumen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak unggahan tanpa pengguna terautentikasi", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const hasil = await unggahDokumen(null, buatFormUnggahSah());

    expect(hasil.sukses).toBe(false);
    expect(mockCreate).toHaveBeenCalledTimes(0);
  });

  it("menolak data formulir yang gagal validasi Zod", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1", name: "Staf" });
    const fd = buatFormUnggahSah();
    fd.set("judul", "AB");
    fd.delete("konfirmasiKeabsahan");

    const hasil = await unggahDokumen(null, fd);

    expect(hasil.sukses).toBe(false);
    expect(hasil.galat?.judul).toBe("Judul minimal 5 karakter");
    expect(mockCreate).toHaveBeenCalledTimes(0);
  });

  it("menolak judul duplikat milik pengguna yang sama", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1", name: "Staf" });
    mockFindFirst.mockResolvedValue({ id: "doc-lama" });

    const hasil = await unggahDokumen(null, buatFormUnggahSah());

    expect(hasil.sukses).toBe(false);
    expect(hasil.pesan).toBe("Duplikasi terdeteksi.");
    expect(mockCreate).toHaveBeenCalledTimes(0);
  });

  it("menyimpan dokumen baru dengan ownerId dari sesi dan merevalidasi tag", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "u1", name: "Staf Sesi" });
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ id: "doc-baru" });

    const hasil = await unggahDokumen(null, buatFormUnggahSah());

    expect(hasil.sukses).toBe(true);
    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        title: "Sertifikat Kopi Gayo Grade 1",
        type: "Certificate",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Staf Sesi",
        notes: "Dokumen siap verifikasi",
        status: "Pending",
        ownerId: "u1",
      },
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith("document", "max");
  });
});
