import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test as setup } from "@playwright/test";

const AUTH_DIR = path.resolve(process.cwd(), "playwright/.auth");

const AKUN_UJI = [
  { nama: "pengguna1", email: "pengguna1@uji.local" },
  { nama: "pengguna2", email: "pengguna2@uji.local" },
  { nama: "admin", email: "admin@uji.local" },
] as const;

for (const akun of AKUN_UJI) {
  setup(`autentikasi ${akun.nama}`, async ({ page }) => {
    const sandi = process.env.SANDI_UJI;
    if (!sandi) {
      throw new Error("SANDI_UJI belum diatur pada .env.test");
    }

    mkdirSync(AUTH_DIR, { recursive: true });

    await page.goto("/masuk");
    await page.getByLabel("Email").fill(akun.email);
    await page.getByLabel("Kata Sandi").fill(sandi);
    await page.getByRole("button", { name: "Masuk" }).click();

    await expect(page).toHaveURL(/\/dasbor/);
    await expect(
      page.getByRole("heading", { name: "Dasbor", level: 1 })
    ).toBeVisible();

    await page
      .context()
      .storageState({ path: path.join(AUTH_DIR, `${akun.nama}.json`) });
  });
}
