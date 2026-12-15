"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { buatItemMilik, hapusItemMilik } from "@/lib/layanan/item";

export type DasborActionState = {
  error?: string;
} | null;

const SkemaBuatItem = z.object({
  title: z.string().trim().min(1, "Judul item wajib diisi.").max(200),
  type: z.string().trim().min(1, "Jenis item wajib diisi.").max(100),
  origin: z.string().trim().min(1, "Asal daerah wajib diisi.").max(100),
  grade: z.string().trim().min(1, "Grade wajib diisi.").max(50),
  notes: z.string().trim().max(500).optional(),
});

const SkemaHapusItem = z.object({
  id: z.string().trim().min(1, "ID item tidak valid."),
});

export async function buatItem(
  _prevState: DasborActionState,
  formData: FormData
): Promise<DasborActionState> {
  const hasil = await ambilSesi();
  if (!hasil) {
    return { error: "Anda harus masuk terlebih dahulu." };
  }

  if (!boleh(hasil.pengguna, "item:buat")) {
    return { error: "Anda tidak memiliki izin untuk membuat item." };
  }

  const parsed = SkemaBuatItem.safeParse({
    title: formData.get("title"),
    type: formData.get("type"),
    origin: formData.get("origin"),
    grade: formData.get("grade"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data item tidak valid.",
    };
  }

  await buatItemMilik(hasil.pengguna, {
    ...parsed.data,
    uploader: hasil.user.name,
  });

  revalidatePath("/dasbor");
  return null;
}

export async function hapusItem(
  _prevState: DasborActionState,
  formData: FormData
): Promise<DasborActionState> {
  const hasil = await ambilSesi();
  if (!hasil) {
    return { error: "Anda harus masuk terlebih dahulu." };
  }

  const parsed = SkemaHapusItem.safeParse({
    id: formData.get("id"),
  });

  if (!parsed.success) {
    return { error: "ID item tidak valid." };
  }

  const deleted = await hapusItemMilik(hasil.pengguna, parsed.data.id);
  if (deleted.count === 0) {
    return { error: "Item tidak ditemukan." };
  }

  revalidatePath("/dasbor");
  return null;
}
