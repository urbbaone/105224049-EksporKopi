import "server-only";

import prisma from "@/src/lib/db";
import { cakupanItem, type Pengguna } from "@/lib/otorisasi";

export type DataItemBaru = {
  title: string;
  type: string;
  origin: string;
  grade: string;
  uploader: string;
  notes?: string;
  sizeKB?: number;
};

export async function daftarItemMilik(p: Pengguna) {
  return prisma.document.findMany({
    where: {
      ...cakupanItem(p),
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function ambilItemMilik(p: Pengguna, id: string) {
  return prisma.document.findFirst({
    where: {
      id,
      ...cakupanItem(p),
    },
  });
}

export async function hapusItemMilik(p: Pengguna, id: string) {
  return prisma.document.deleteMany({
    where: {
      id,
      ...cakupanItem(p),
    },
  });
}

export async function buatItemMilik(p: Pengguna, data: DataItemBaru) {
  return prisma.document.create({
    data: {
      title: data.title,
      type: data.type,
      origin: data.origin,
      grade: data.grade,
      uploader: data.uploader,
      notes: data.notes,
      sizeKB: data.sizeKB ?? 0,
      pemilikId: p.id,
    },
  });
}
