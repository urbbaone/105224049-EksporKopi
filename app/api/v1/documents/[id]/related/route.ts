// app/api/v1/documents/[id]/related/route.ts
// Route Handler API v1 untuk GET resource berelasi milik suatu Document.
// Catatan: prisma/schema.prisma hanya memiliki 1 model (Document) tanpa foreign key,
// sehingga relasi dikorelasikan berdasarkan asal daerah (origin) ke dokumen lain & varietas kopi.

import { NextRequest, NextResponse } from "next/server";
import db from "@/src/lib/db";
import { mockCoffees } from "@/src/lib/mockData";
import { problemResponse, readDocumentId } from "@/src/lib/api/problem";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/documents/[id]/related
 * Mengambil dokumen lain dan varietas kopi yang berelasi berdasarkan origin dokumen.
 */
export async function GET(request: NextRequest, { params }: RouteContext) {
  const instance = request.nextUrl.pathname;
  const idResult = await readDocumentId(params, instance);
  if (!idResult.ok) {
    return idResult.response;
  }

  try {
    const document = await db.document.findUnique({
      where: { id: idResult.id },
    });

    if (!document) {
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/not-found",
        title: "Not Found",
        status: 404,
        detail: `Dokumen dengan ID '${idResult.id}' tidak ditemukan.`,
        instance,
      });
    }

    const originLower = document.origin.toLowerCase();

    const relatedDocuments = await db.document.findMany({
      where: {
        origin: { equals: document.origin, mode: "insensitive" },
        id: { not: document.id },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const relatedVarieties = mockCoffees.filter((coffee) => {
      const regionLower = coffee.region.toLowerCase();
      return (
        regionLower.includes(originLower) || originLower.includes(regionLower)
      );
    });

    return NextResponse.json(
      {
        data: {
          documentId: document.id,
          origin: document.origin,
          relatedDocuments,
          relatedVarieties,
        },
        meta: {
          relatedDocumentsCount: relatedDocuments.length,
          relatedVarietiesCount: relatedVarieties.length,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`[GET /api/v1/documents/${idResult.id}/related] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal mengambil resource berelasi.",
      instance,
    });
  }
}
