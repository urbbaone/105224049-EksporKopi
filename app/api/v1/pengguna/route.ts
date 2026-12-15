import { NextResponse } from "next/server";
import prisma from "@/src/lib/db";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";

function problem(status: number, title: string, detail: string) {
  return NextResponse.json(
    { status, title, detail },
    { status, headers: { "Content-Type": "application/problem+json" } }
  );
}

export async function GET() {
  const hasil = await ambilSesi();
  if (!hasil) {
    return problem(401, "Unauthorized", "Sesi tidak ditemukan.");
  }

  if (!boleh(hasil.pengguna, "pengguna:lihat")) {
    return problem(
      403,
      "Forbidden",
      "Anda tidak memiliki izin untuk melihat daftar pengguna."
    );
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return NextResponse.json({ data: users }, { status: 200 });
}
