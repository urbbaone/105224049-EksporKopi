// app/api/v1/cuaca/route.ts
// Route Handler API v1 untuk mengambil cuaca terkini dari layanan eksternal

import { NextRequest } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problemResponse } from "@/src/lib/api/problem";

/**
 * GET /api/v1/cuaca
 * Mengambil suhu dan waktu terkini; mengembalikan 503 Problem Details bila layanan eksternal gagal.
 */
export async function GET(request: NextRequest) {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/service-unavailable",
      title: "Service Unavailable",
      status: 503,
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: request.nextUrl.pathname,
    });
  }

  return Response.json(cuaca, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
