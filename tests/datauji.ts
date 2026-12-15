import prisma from "@/src/lib/db";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = { id: "uji-pengguna-a", peran: "PENGGUNA" };
export const B: Pengguna = { id: "uji-pengguna-b", peran: "PENGGUNA" };
export const ADMIN: Pengguna = { id: "uji-admin", peran: "ADMIN" };

export async function buatDataUji() {
  await prisma.document.deleteMany({
    where: {
      pemilikId: { in: [A.id, B.id, ADMIN.id] },
    },
  });

  await prisma.user.deleteMany({
    where: {
      email: {
        in: ["a@contoh.test", "b@contoh.test", "admin@contoh.test"],
      },
    },
  });

  await prisma.user.createMany({
    data: [
      {
        id: A.id,
        name: "Pengguna A",
        email: "a@contoh.test",
        role: "EXPORTER",
      },
      {
        id: B.id,
        name: "Pengguna B",
        email: "b@contoh.test",
        role: "EXPORTER",
      },
      {
        id: ADMIN.id,
        name: "Admin",
        email: "admin@contoh.test",
        role: "ADMIN",
      },
    ],
  });

  const item = await prisma.document.create({
    data: {
      title: "Sertifikat Kopi Uji A",
      type: "Certificate",
      origin: "Aceh Gayo",
      grade: "Grade 1",
      uploader: "Pengguna A",
      pemilikId: A.id,
    },
  });

  return { item };
}
