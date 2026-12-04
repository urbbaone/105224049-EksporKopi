import { Suspense } from "react";
import type { Metadata } from "next";
import { daftarItem } from "@/lib/data";
import { daftarDocumentPublik } from "@/lib/layanan/document";
import DaftarItem from "@/components/DaftarItem";
import ItemTerbaru from "@/components/ItemTerbaru";
import KartuCuaca from "@/components/KartuCuaca";

export const metadata: Metadata = {
  title: "Katalog Kopi | Nusantara Coffee Export",
  description:
    "Katalog varietas kopi ekspor premium Indonesia berstandar mutu internasional.",
};

export default async function HalamanKatalog() {
  const { items: documents, diambilPada } = await daftarDocumentPublik();
  const waktuWIB = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <main id="konten" className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#2c1810]">
          Katalog Varietas Kopi Ekspor
        </h1>
        <p className="mt-2 text-sm text-[#7a5e4d]">
          Daftar komoditas kopi single origin unggulan Indonesia siap ekspor dengan
          traceability dan sertifikasi mutu Grade 1.
        </p>
        <p className="mt-1 text-xs font-medium text-[#7a5e4d]">
          Data diambil pukul {waktuWIB} WIB
        </p>
        <Suspense
          fallback={
            <p className="mt-2 text-xs text-[#7a5e4d]">Memuat suhu kampus…</p>
          }
        >
          <KartuCuaca />
        </Suspense>
      </div>

      <section aria-label="Item Unggulan Terbaru">
        <h2 className="mb-3 text-lg font-bold text-[#2c1810]">
          Item Unggulan Terbaru
        </h2>
        <ItemTerbaru />
      </section>

      <section aria-label="Daftar Dokumen Ekspor">
        <h2 className="mb-3 text-lg font-bold text-[#2c1810]">
          Dokumen Ekspor Terdaftar ({documents.length})
        </h2>
        {documents.length === 0 ? (
          <div className="rounded-xl border border-[#e8ddd0] bg-white p-6 text-sm text-[#7a5e4d] shadow-sm">
            Belum ada dokumen ekspor di basis data.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((doc) => (
              <article
                key={doc.id}
                className="rounded-xl border border-[#e8ddd0] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wide text-amber-800">
                    {doc.type}
                  </span>
                  <span className="rounded-full bg-amber-100/70 px-2.5 py-0.5 font-medium text-[#2c1810]">
                    {doc.status}
                  </span>
                </div>
                <h3 className="mt-2 font-bold text-[#2c1810]">{doc.title}</h3>
                <p className="mt-1 text-xs text-[#7a5e4d]">
                  {doc.origin} · {doc.grade} · {doc.uploader}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Daftar Lengkap Katalog">
        <h2 className="mb-3 text-lg font-bold text-[#2c1810]">
          Semua Varietas Kopi
        </h2>
        <DaftarItem items={daftarItem} />
      </section>
    </main>
  );
}
