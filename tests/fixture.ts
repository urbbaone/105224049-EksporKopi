import prisma from "@/src/lib/db";
import { auth } from "@/lib/auth";
import { buatItemMilik, type DataItemBaru } from "@/lib/layanan/item";
import type { Pengguna, Peran } from "@/lib/otorisasi";

function pastikanDbUji(): void {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Fixture: DATABASE_URL tidak tersedia.");
  }

  let dbName = "";
  try {
    dbName = new URL(url).pathname.replace(/^\/+/, "");
  } catch {
    throw new Error("Fixture: format DATABASE_URL tidak valid.");
  }

  if (!dbName.includes("_uji")) {
    throw new Error(
      "Fixture menolak berjalan: basis data pada DATABASE_URL harus memuat '_uji'."
    );
  }
}

export async function bersihkanDb(): Promise<void> {
  pastikanDbUji();

  await prisma.document.deleteMany();
  await prisma.cryptoKey.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}

export type OpsiAkunUji = {
  nama: string;
  email: string;
  peran?: Peran;
};

export type AkunUji = {
  id: string;
  nama: string;
  email: string;
  peran: Peran;
  pengguna: Pengguna;
};

export async function buatAkunUji(opsi: OpsiAkunUji): Promise<AkunUji> {
  pastikanDbUji();

  const sandi = process.env.SANDI_UJI;
  if (!sandi) {
    throw new Error("Fixture: variabel SANDI_UJI belum diatur di .env.test.");
  }

  if (!opsi.email.endsWith("@uji.local")) {
    throw new Error("Fixture: email akun uji harus memakai domain @uji.local.");
  }

  const peran: Peran = opsi.peran ?? "PENGGUNA";

  const hasil = await auth.api.signUpEmail({
    body: {
      name: opsi.nama,
      email: opsi.email,
      password: sandi,
    },
  });

  const userId = hasil.user.id;

  if (peran === "ADMIN") {
    await prisma.user.update({
      where: { id: userId },
      data: { role: "ADMIN" },
    });
  }

  return {
    id: userId,
    nama: opsi.nama,
    email: opsi.email,
    peran,
    pengguna: {
      id: userId,
      peran,
    },
  };
}

export async function buatItemUji(
  pemilik: Pengguna,
  overrides?: Partial<DataItemBaru>
) {
  pastikanDbUji();

  return buatItemMilik(pemilik, {
    title: overrides?.title ?? "Sertifikat Kopi Uji",
    type: overrides?.type ?? "Certificate",
    origin: overrides?.origin ?? "Aceh Gayo",
    grade: overrides?.grade ?? "Grade 1",
    uploader: overrides?.uploader ?? "Pengguna Uji",
    notes: overrides?.notes,
    sizeKB: overrides?.sizeKB ?? 128,
  });
}
