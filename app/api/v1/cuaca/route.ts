// app/api/v1/cuaca/route.ts
// Route Handler API v1 untuk mengambil cuaca terkini dari layanan eksternal

import { NextRequest } from "next/server";
import { z } from "zod";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problemResponse, validationProblem } from "@/src/lib/api/problem";

const cuacaQuerySchema = z.object({
  lat: z.coerce.number().min(-90, "Latitude minimal -90").max(90, "Latitude maksimal 90").optional(),
  lon: z.coerce.number().min(-180, "Longitude minimal -180").max(180, "Longitude maksimal 180").optional(),
});

/**
 * GET /api/v1/cuaca
 * Mengambil suhu dan waktu terkini; mengembalikan 503 Problem Details bila layanan eksternal gagal.
 */
export async function GET(request: NextRequest) {
  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = cuacaQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return validationProblem(parsed.error, request.nextUrl.pathname, "Koordinat cuaca tidak valid.");
  }

  const cuaca = await ambilCuaca(parsed.data.lat, parsed.data.lon);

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
