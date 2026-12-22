import { expect, test } from "@playwright/test";

test.use({ storageState: "playwright/.auth/pengguna1.json" });

test("pengguna1 menambah item lewat formulir dan tampil di daftar item dasbor", async ({
  page,
}) => {
  const judulBaru = "Sertifikat E2E Kopi Kintamani";

  await page.goto("/dasbor");
  await expect(
    page.getByRole("heading", { name: "Tambah Item Baru", level: 2 })
  ).toBeVisible();

  await page.getByLabel("Judul Item").fill(judulBaru);
  await page.getByLabel("Jenis Dokumen").fill("Certificate");
  await page.getByLabel("Asal Daerah").fill("Bali Kintamani");
  await page.getByLabel("Grade Kopi").fill("Grade 1");
  await page.getByLabel("Catatan").fill("Dibuat melalui uji E2E Playwright");

  await page.getByRole("button", { name: "Simpan Item" }).click();

  await expect(page.getByText(judulBaru)).toBeVisible();
  await expect(page.getByText(/Bali Kintamani/)).toBeVisible();
});
