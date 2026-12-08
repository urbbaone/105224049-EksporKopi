// app/api/v1/auth/me/route.ts
// Mengembalikan identitas pengguna yang sedang terautentikasi (401 jika tidak ada sesi).

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/src/lib/auth/rbac";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) {
    return auth.response;
  }

  return NextResponse.json({ data: auth.user }, { status: 200 });
}
