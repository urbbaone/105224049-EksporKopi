import { beforeEach, describe, expect, it, vi } from "vitest";
import { A, ADMIN, B, buatDataUji } from "../datauji";
import type { Pengguna } from "@/lib/otorisasi";

vi.mock("server-only", () => ({}));

const mockAmbilSesi = vi.fn();
vi.mock("@/lib/dal", () => ({
  ambilSesi: () => mockAmbilSesi(),
}));

import { DELETE } from "@/app/api/v1/items/[id]/route";
import { GET } from "@/app/api/v1/pengguna/route";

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

describe("Matriks Akses API", () => {
  let itemId: string;

  beforeEach(async () => {
    const { item } = await buatDataUji();
    itemId = item.id;
  });

  it.each([
    { nama: "tanpa sesi -> 401", pengguna: null, expectedStatus: 401 },
    { nama: "pengguna lain B (IDOR) -> 404", pengguna: B, expectedStatus: 404 },
    { nama: "pemilik A -> 204", pengguna: A, expectedStatus: 204 },
    { nama: "ADMIN -> 204", pengguna: ADMIN, expectedStatus: 204 },
  ])(
    "DELETE /api/v1/items/[id]: $nama",
    async ({ pengguna, expectedStatus }) => {
      setSesi(pengguna);
      const req = new Request(`http://localhost:3000/api/v1/items/${itemId}`, {
        method: "DELETE",
      });
      const res = await DELETE(req, { params: Promise.resolve({ id: itemId }) });
      expect(res.status).toBe(expectedStatus);
    }
  );

  it.each([
    { nama: "tanpa sesi -> 401", pengguna: null, expectedStatus: 401 },
    { nama: "PENGGUNA A -> 403", pengguna: A, expectedStatus: 403 },
    { nama: "ADMIN -> 200", pengguna: ADMIN, expectedStatus: 200 },
  ])("GET /api/v1/pengguna: $nama", async ({ pengguna, expectedStatus }) => {
    setSesi(pengguna);
    const res = await GET();
    expect(res.status).toBe(expectedStatus);
  });
});
