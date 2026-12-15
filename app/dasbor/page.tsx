import { sesiWajib } from "@/lib/dal";
import { daftarItemMilik } from "@/lib/layanan/item";
import { buatItem } from "./actions";
import { FormHapusItem } from "./form-hapus-item";

export const dynamic = "force-dynamic";

export default async function HalamanDasbor() {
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
          <input
            name="title"
            required
            placeholder="Judul item"
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            name="type"
            required
            placeholder="Jenis (mis. Certificate)"
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            name="origin"
            required
            placeholder="Asal daerah (mis. Aceh Gayo)"
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            name="grade"
            required
            placeholder="Grade (mis. Grade 1)"
            className="rounded-md border px-3 py-2 text-sm"
          />
          <input
            name="notes"
            placeholder="Catatan (opsional)"
            className="rounded-md border px-3 py-2 text-sm sm:col-span-2"
          />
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
