import { NextResponse } from "next/server";
import { z } from "zod";
import { ambilSesi } from "@/lib/dal";
import { ambilItemMilik, hapusItemMilik } from "@/lib/layanan/item";

function problem(status: number, title: string, detail: string) {
  return NextResponse.json(
    { status, title, detail },
    { status, headers: { "Content-Type": "application/problem+json" } }
  );
}

const SkemaId = z.string().trim().min(1);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const hasil = await ambilSesi();
  if (!hasil) {
    return problem(401, "Unauthorized", "Sesi tidak ditemukan.");
  }

  const { id } = await context.params;
  const parsed = SkemaId.safeParse(id);
  if (!parsed.success) {
    return problem(400, "Bad Request", "Parameter id tidak valid.");
  }

  const item = await ambilItemMilik(hasil.pengguna, parsed.data);
  if (!item) {
    return problem(404, "Not Found", "Item tidak ditemukan.");
  }

  return NextResponse.json({ data: item }, { status: 200 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const hasil = await ambilSesi();
  if (!hasil) {
    return problem(401, "Unauthorized", "Sesi tidak ditemukan.");
  }

  const { id } = await context.params;
  const parsed = SkemaId.safeParse(id);
  if (!parsed.success) {
    return problem(400, "Bad Request", "Parameter id tidak valid.");
  }

  const deleted = await hapusItemMilik(hasil.pengguna, parsed.data);
  if (deleted.count === 0) {
    return problem(404, "Not Found", "Item tidak ditemukan.");
  }

  return new NextResponse(null, { status: 204 });
}
