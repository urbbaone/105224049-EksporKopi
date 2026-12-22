import { existsSync } from "node:fs";
import path from "node:path";

const envTestPath = path.resolve(process.cwd(), ".env.test");

if (!existsSync(envTestPath)) {
  console.error("Gagal: berkas .env.test tidak ditemukan di root repositori.");
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Gagal: variabel DATABASE_URL tidak tersedia pada lingkungan pengujian.");
  process.exit(1);
}

let dbName = "";
try {
  const parsed = new URL(databaseUrl);
  dbName = parsed.pathname.replace(/^\/+/, "");
} catch {
  console.error("Gagal: format DATABASE_URL tidak valid.");
  process.exit(1);
}

if (!dbName.includes("_uji")) {
  console.error(
    "Gagal: nama basis data pada DATABASE_URL harus memuat '_uji' agar tidak mengenai basis data pengembangan."
  );
  process.exit(1);
}

console.log("OK: .env.test tersedia dan DATABASE_URL mengarah ke basis data uji (_uji).");
