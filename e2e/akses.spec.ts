import { expect, test } from "@playwright/test";
import { Client } from "pg";

async function hitungDokumenBerdasarkanJudul(judul: string): Promise<number> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL tidak tersedia untuk verifikasi E2E.");
  }
  const dbName = new URL(connectionString).pathname.replace(/^\/+/, "");
  if (!dbName.includes("_uji")) {
    throw new Error("Verifikasi E2E ditolak: DATABASE_URL tidak memuat '_uji'.");
  }

  const client = new Client({ connectionString });
  await client.connect();
  try {
    const res = await client.query<{ jumlah: number }>(
      "SELECT COUNT(*)::int AS jumlah FROM documents WHERE title = $1",
      [judul]
    );
    return res.rows[0]?.jumlah ?? 0;
  } finally {
    await client.end();
  }
}

test.describe("Kontrol akses tanpa login", () => {
  test("GET /dasbor tanpa login dialihkan ke /masuk", async ({ page }) => {
    await page.goto("/dasbor");
    await expect(page).toHaveURL(/\/masuk/);
    await expect(
      page.getByRole("heading", { name: "Masuk", level: 1 })
    ).toBeVisible();
  });

  test("POST /api/v1/documents tanpa login menghasilkan 401 dan tidak menambah data di basis data", async ({
    request,
  }) => {
    const judulIlegal = "Dokumen Tanpa Login E2E 401";
    const response = await request.post("/api/v1/documents", {
      data: {
        title: judulIlegal,
        type: "Certificate",
        origin: "Aceh Gayo",
        grade: "Grade 1",
        uploader: "Anonim",
      },
    });

    expect(response.status()).toBe(401);

    const jumlah = await hitungDokumenBerdasarkanJudul(judulIlegal);
    expect(jumlah).toBe(0);
  });
});

test.describe("Kontrol akses pengguna1 (peran PENGGUNA)", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("GET /api/v1/pengguna sebagai pengguna1 menghasilkan 403 dan tidak memuat email", async ({
    request,
  }) => {
    const response = await request.get("/api/v1/pengguna");
    const teks = await response.text();

    expect(response.status()).toBe(403);
    expect(teks).not.toContain("@uji.local");
    expect(teks).not.toContain("admin@uji.local");
  });

  test("GET /api/v1/items/9002 sebagai pengguna1 menghasilkan 404 dan tidak memuat judul item pengguna2", async ({
    request,
  }) => {
    const response = await request.get("/api/v1/items/9002");
    const teks = await response.text();

    expect(response.status()).toBe(404);
    expect(teks).not.toContain("Invoice Rahasia Toraja 9002");
  });
});

test.describe("Kontrol akses admin (peran ADMIN)", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("GET /api/v1/pengguna sebagai admin menghasilkan 200 (kontrol positif)", async ({
    request,
  }) => {
    const response = await request.get("/api/v1/pengguna");
    expect(response.status()).toBe(200);

    const body = (await response.json()) as {
      data: Array<{ email: string; role: string }>;
    };
    const emails = body.data.map((u) => u.email);
    expect(emails).toContain("pengguna1@uji.local");
    expect(emails).toContain("pengguna2@uji.local");
    expect(emails).toContain("admin@uji.local");
  });
});
