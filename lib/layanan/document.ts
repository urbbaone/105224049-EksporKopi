import { cacheLife, cacheTag } from "next/cache";
import db from "@/src/lib/db";

/**
 * Mengambil seluruh daftar Document publik dari PostgreSQL dengan Next.js Cache Components.
 */
export async function daftarDocumentPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("document");

  const items = await db.document.findMany({
    orderBy: { id: "asc" },
  });

  return {
    items,
    diambilPada: new Date().toISOString(),
  };
}
