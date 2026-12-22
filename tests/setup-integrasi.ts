import { afterAll, vi } from "vitest";

vi.mock("server-only", () => ({}));

function pastikanDatabaseUji(): void {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Penjaga integrasi: DATABASE_URL tidak ditemukan pada lingkungan pengujian."
    );
  }

  let dbName = "";
  try {
    dbName = new URL(url).pathname.replace(/^\/+/, "");
  } catch {
    throw new Error("Penjaga integrasi: format DATABASE_URL tidak valid.");
  }

  if (!dbName.includes("_uji")) {
    throw new Error(
      "Penjaga integrasi: nama basis data pada DATABASE_URL wajib memuat '_uji'."
    );
  }
}

pastikanDatabaseUji();

afterAll(async () => {
  const { default: prisma } = await import("@/src/lib/db");
  await prisma.$disconnect();
});
