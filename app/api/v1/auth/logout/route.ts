// app/api/v1/auth/logout/route.ts
// Menghapus cookie sesi pengguna.

import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/src/lib/auth/session";

export async function POST() {
  const response = NextResponse.json(
    { data: { message: "Berhasil keluar dari sesi." } },
    { status: 200 }
  );
  clearSessionCookie(response);
  return response;
}
