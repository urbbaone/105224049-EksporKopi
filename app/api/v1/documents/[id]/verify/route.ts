// app/api/v1/documents/[id]/verify/route.ts
// Endpoint verifikasi tanda tangan digital Ed25519 dokumen ekspor (Bagian A — Tugas 3)

import { NextRequest, NextResponse } from "next/server";
import db from "@/src/lib/db";
import { problemResponse, readDocumentId } from "@/src/lib/api/problem";
import {
  canReadDocument,
  forbiddenProblem,
  requireAuth,
} from "@/src/lib/auth/rbac";
import { verifyDocumentSignature } from "@/src/lib/crypto/signature";
import { recordSecurityEvent } from "@/src/lib/security/detector";
import { extractClientIp } from "@/src/lib/security/logger";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/documents/[id]/verify
 * Memverifikasi keaslian dan integritas tanda tangan digital dokumen menggunakan kunci publik Ed25519.
 */
export async function GET(request: NextRequest, { params }: RouteContext) {
  const instance = request.nextUrl.pathname;
  const sourceIp = extractClientIp(request);
  const auth = requireAuth(request);
  if (!auth.ok) {
    recordSecurityEvent({
      eventType: "AUTH_UNAUTHENTICATED",
      severity: "LOW",
      actor: "anonymous",
      sourceIp,
      path: instance,
      method: "GET",
      statusCode: 401,
      outcome: "DENIED",
    });
    return auth.response;
  }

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

    if (!canReadDocument(auth.user, document)) {
      recordSecurityEvent({
        eventType: "ACCESS_DENIED_IDOR",
        severity: "MEDIUM",
        actor: auth.user.id,
        sourceIp,
        path: instance,
        method: "GET",
        statusCode: 403,
        outcome: "DENIED",
        details: { targetDocId: idResult.id, role: auth.user.role },
      });
      return forbiddenProblem(
        instance,
        "Anda tidak memiliki izin untuk memverifikasi dokumen milik pengguna lain."
      );
    }

    const verification = await verifyDocumentSignature(document);

    return NextResponse.json(
      {
        data: {
          documentId: document.id,
          status: document.status,
          ...verification,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`[GET /api/v1/documents/${idResult.id}/verify] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal memverifikasi tanda tangan dokumen.",
      instance,
    });
  }
}
