import { Suspense } from "react";
import { sesiWajib } from "@/lib/dal";
import { daftarItemMilik } from "@/lib/layanan/item";
import { buatItem } from "./actions";
import { FormHapusItem } from "./form-hapus-item";

async function KontenDasbor() {
  const { user, pengguna } = await sesiWajib();
  const items = await daftarItemMilik(pengguna);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Dasbor</h1>
        <p className="text-sm text-neutral-600">
          Masuk sebagai {user.name} ({user.email}) — Peran: {pengguna.peran}
        </p>
      </div>

      <section className="rounded-md border p-4">
        <h2 className="mb-3 text-lg font-semibold">Tambah Item Baru</h2>
        <form
          action={async (formData) => {
            "use server";
            await buatItem(null, formData);
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="item-title" className="mb-1 block text-xs font-medium">
              Judul Item
            </label>
            <input
              id="item-title"
              name="title"
              required
              placeholder="Judul item"
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="item-type" className="mb-1 block text-xs font-medium">
              Jenis Dokumen
            </label>
            <input
              id="item-type"
              name="type"
              required
              placeholder="Jenis (mis. Certificate)"
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="item-origin" className="mb-1 block text-xs font-medium">
              Asal Daerah
            </label>
            <input
              id="item-origin"
              name="origin"
              required
              placeholder="Asal daerah (mis. Aceh Gayo)"
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="item-grade" className="mb-1 block text-xs font-medium">
              Grade Kopi
            </label>
            <input
              id="item-grade"
              name="grade"
              required
              placeholder="Grade (mis. Grade 1)"
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="item-notes" className="mb-1 block text-xs font-medium">
              Catatan
            </label>
            <input
              id="item-notes"
              name="notes"
              placeholder="Catatan (opsional)"
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 sm:col-span-2"
          >
            Simpan Item
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">
          Daftar Item ({items.length})
        </h2>

        {items.length === 0 ? (
          <p className="rounded-md border p-4 text-sm text-neutral-600">
            Belum ada item dalam cakupan Anda.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-md border p-4"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-xs text-neutral-500">
                    {item.type} · {item.origin} · {item.grade} · Status:{" "}
                    {item.status}
                  </p>
                </div>
                <FormHapusItem id={item.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function HalamanDasbor() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-8">
          <p className="text-sm text-neutral-600">Memuat dasbor...</p>
        </main>
      }
    >
      <KontenDasbor />
    </Suspense>
  );
}
