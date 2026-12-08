"use server";
// app/unggah/actions.ts — Server Action pengunggahan dokumen ekspor
// Validasi server-side + pemeriksaan autentikasi & kepemilikan wajib

import { revalidateTag } from "next/cache";
import { skemaUnggah, type DataUnggah } from "@/lib/schema";
import { getCurrentUser } from "@/src/lib/auth/session";
import db from "@/src/lib/db";

export interface HasilUnggah {
  sukses: boolean;
  pesan: string;
  galat?: Partial<Record<keyof DataUnggah, string>>;
}

export async function unggahDokumen(
  _state: HasilUnggah | null,
  formData: FormData
): Promise<HasilUnggah> {
  // ── 0. Pemeriksaan autentikasi di sisi server ────────────────────────────
  const user = await getCurrentUser();
  if (!user) {
    return {
      sukses: false,
      pesan: "Autentikasi diperlukan. Silakan masuk terlebih dahulu sebelum mengunggah dokumen.",
    };
  }

  // ── 1. Parsing data mentah dari FormData ────────────────────────────────
  const dataRaw = {
    judul: formData.get("judul"),
    jenisDokumen: formData.get("jenisDokumen"),
    asalDaerah: formData.get("asalDaerah"),
    gradKopi: formData.get("gradKopi"),
    pengunggah: formData.get("pengunggah"),
    tanggalDokumen: formData.get("tanggalDokumen"),
    catatan: formData.get("catatan") ?? undefined,
    // Checkbox: browser mengirim nilai "on" saat dicentang, tidak ada nilai jika tidak dicentang
    konfirmasiKeabsahan: formData.get("konfirmasiKeabsahan") === "on" ? true : undefined,
  };

  // ── 2. Validasi schema Zod di sisi server ────────────────────────────────
  const hasil = skemaUnggah.safeParse(dataRaw);
  if (!hasil.success) {
    const galat: Partial<Record<keyof DataUnggah, string>> = {};
    for (const err of hasil.error.issues) {
      const field = err.path[0] as keyof DataUnggah;
      if (field && !galat[field]) {
        galat[field] = err.message;
      }
    }
    return { sukses: false, pesan: "Data tidak valid. Periksa kolom yang ditandai.", galat };
  }

  // ── 3. Aturan semantik: cek duplikasi judul dokumen di database ─────────
  const existing = await db.document.findFirst({
    where: {
      title: hasil.data.judul,
      ownerId: user.id,
    },
    select: { id: true },
  });
  if (existing) {
    return {
      sukses: false,
      pesan: "Duplikasi terdeteksi.",
      galat: {
        judul: `Dokumen dengan judul "${hasil.data.judul}" sudah ada di repositori Anda.`,
      },
    };
  }

  // ── 4. Simpan ke database dengan ownerId pengguna terautentikasi ─────────
  await db.document.create({
    data: {
      title: hasil.data.judul,
      type: hasil.data.jenisDokumen,
      origin: hasil.data.asalDaerah,
      grade: hasil.data.gradKopi,
      uploader: user.name,
      notes: hasil.data.catatan ?? null,
      status: "Pending",
      ownerId: user.id,
    },
  });

  revalidateTag("document", "max");

  return {
    sukses: true,
    pesan: `Dokumen "${hasil.data.judul}" berhasil diantrekan untuk verifikasi.`,
  };
}
