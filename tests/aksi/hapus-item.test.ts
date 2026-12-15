import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/src/lib/db";
import { A, B, buatDataUji } from "../datauji";
import type { Pengguna } from "@/lib/otorisasi";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockAmbilSesi = vi.fn();
vi.mock("@/lib/dal", () => ({
  ambilSesi: () => mockAmbilSesi(),
}));

import { hapusItem } from "@/app/dasbor/actions";

function setSesi(pengguna: Pengguna | null) {
  if (!pengguna) {
    mockAmbilSesi.mockResolvedValue(null);
    return;
  }
  mockAmbilSesi.mockResolvedValue({
    pengguna,
    user: { id: pengguna.id, name: "Uji", email: `${pengguna.id}@contoh.test` },
    sesi: { session: { id: "sesi-uji" } },
  });
}

describe("Server Action hapusItem", () => {
  let itemId: string;

  beforeEach(async () => {
    const { item } = await buatDataUji();
    itemId = item.id;
  });

  it.each([
    {
      nama: "tanpa sesi ditolak",
      pengguna: null,
      expectedError: "Anda harus masuk terlebih dahulu.",
      expectedCount: 1,
    },
    {
      nama: "pengguna lain B (IDOR) ditolak",
      pengguna: B,
      expectedError: "Item tidak ditemukan.",
      expectedCount: 1,
    },
    {
      nama: "pemilik A berhasil menghapus",
      pengguna: A,
      expectedError: null,
      expectedCount: 0,
    },
  ])("$nama", async ({ pengguna, expectedError, expectedCount }) => {
    setSesi(pengguna);
    const formData = new FormData();
    formData.set("id", itemId);

    const result = await hapusItem(null, formData);

    if (expectedError) {
      expect(result?.error).toBe(expectedError);
    } else {
      expect(result).toBeNull();
    }

    const remaining = await prisma.document.count({
      where: { id: itemId },
    });
    expect(remaining).toBe(expectedCount);
  });
});
