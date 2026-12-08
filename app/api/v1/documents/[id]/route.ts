// app/api/v1/documents/[id]/route.ts
// Route Handler API v1 untuk detail Document: GET, PATCH (parsial), DELETE (tanpa PUT)

import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import db from "@/src/lib/db";
import { Prisma } from "@/src/generated/prisma/client";
import { patchDocumentV1Schema } from "@/src/lib/api/document-schema";
import {
  parseJsonBody,
  problemResponse,
  readDocumentId,
  validationProblem,
} from "@/src/lib/api/problem";
import {
  canDeleteDocument,
  canReadDocument,
  canUpdateDocument,
  forbiddenProblem,
  requireAuth,
} from "@/src/lib/auth/rbac";
import { recordSecurityEvent } from "@/src/lib/security/detector";
import { extractClientIp } from "@/src/lib/security/logger";
import { signDocumentVerification } from "@/src/lib/crypto/signature";

type RouteContext = { params: Promise<{ id: string }> };

function getPrismaErrorCode(error: unknown): string | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code;
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function notFoundProblem(id: string, instance: string) {
  return problemResponse({
    type: "https://api.nusantara-coffee.local/problems/not-found",
    title: "Not Found",
    status: 404,
    detail: `Dokumen dengan ID '${id}' tidak ditemukan.`,
    instance,
  });
}

/**
 * GET /api/v1/documents/[id]
 * Mengambil detail satu dokumen berdasarkan ID.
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
      return notFoundProblem(idResult.id, instance);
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
        "Anda tidak memiliki izin untuk mengakses dokumen milik pengguna lain."
      );
    }

    return NextResponse.json({ data: document }, { status: 200 });
  } catch (error) {
    console.error(`[GET /api/v1/documents/${idResult.id}] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal mengambil detail dokumen.",
      instance,
    });
  }
}

/**
 * PATCH /api/v1/documents/[id]
 * Pembaruan parsial dokumen; menolak body kosong (422) dan menangani P2025 (404).
 */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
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
      method: "PATCH",
      statusCode: 401,
      outcome: "DENIED",
    });
    return auth.response;
  }

  const idResult = await readDocumentId(params, instance);
  if (!idResult.ok) {
    return idResult.response;
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = patchDocumentV1Schema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  const { title, type, status, origin, grade, uploader, notes, sizeKB } =
    parsedBody.data;

  const data: Prisma.DocumentUpdateInput = {
    ...(title !== undefined ? { title } : {}),
    ...(type !== undefined ? { type } : {}),
    ...(status !== undefined ? { status } : {}),
    ...(origin !== undefined ? { origin } : {}),
    ...(grade !== undefined ? { grade } : {}),
    ...(uploader !== undefined ? { uploader } : {}),
    ...(notes !== undefined ? { notes } : {}),
    ...(sizeKB !== undefined ? { sizeKB } : {}),
  };

  try {
    const existing = await db.document.findUnique({
      where: { id: idResult.id },
      select: {
        id: true,
        ownerId: true,
        title: true,
        type: true,
        status: true,
        origin: true,
        grade: true,
        uploader: true,
        notes: true,
      },
    });

    if (!existing) {
      return notFoundProblem(idResult.id, instance);
    }

    const permission = canUpdateDocument(auth.user, existing, { status });
    if (!permission.allowed) {
      const isRbac = existing.ownerId === auth.user.id;
      recordSecurityEvent({
        eventType: isRbac ? "ACCESS_DENIED_RBAC" : "ACCESS_DENIED_IDOR",
        severity: "MEDIUM",
        actor: auth.user.id,
        sourceIp,
        path: instance,
        method: "PATCH",
        statusCode: 403,
        outcome: "DENIED",
        details: { targetDocId: idResult.id, role: auth.user.role },
      });
      return forbiddenProblem(instance, permission.reason);
    }

    // Integrasi Tanda Tangan Digital Ed25519 (Bagian A):
    // Ketika VERIFIER atau ADMIN memverifikasi / menolak dokumen, sistem menandatangani
    // payload kanonik dokumen menggunakan kunci privat Ed25519 aktif.
    if (
      (auth.user.role === "VERIFIER" || auth.user.role === "ADMIN") &&
      (status === "Verified" || status === "Rejected")
    ) {
      const signMeta = await signDocumentVerification({
        document: {
          id: existing.id,
          title: title ?? existing.title,
          type: type ?? existing.type,
          status,
          origin: origin ?? existing.origin,
          grade: grade ?? existing.grade,
          uploader: uploader ?? existing.uploader,
          notes: notes !== undefined ? notes : existing.notes,
        },
        verifierId: auth.user.id,
      });
      Object.assign(data, signMeta);
    }

    const updated = await db.document.update({
      where: { id: idResult.id },
      data,
    });

    revalidateTag("document", "max");

    return NextResponse.json({ data: updated }, { status: 200 });
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === "P2025") {
      return notFoundProblem(idResult.id, instance);
    }

    console.error(`[PATCH /api/v1/documents/${idResult.id}] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal memperbarui dokumen.",
      instance,
    });
  }
}

/**
 * DELETE /api/v1/documents/[id]
 * Menghapus dokumen berdasarkan ID.
 * Mengembalikan 204 No Content tanpa body saat sukses, 404 untuk P2025, dan 409 untuk konflik FK (P2003).
 */
export async function DELETE(request: NextRequest, { params }: RouteContext) {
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
      method: "DELETE",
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
    const existing = await db.document.findUnique({
      where: { id: idResult.id },
      select: {
        id: true,
        ownerId: true,
        title: true,
        type: true,
        status: true,
        origin: true,
        grade: true,
        uploader: true,
        notes: true,
      },
    });

    if (!existing) {
      return notFoundProblem(idResult.id, instance);
    }

    if (!canDeleteDocument(auth.user, existing)) {
      recordSecurityEvent({
        eventType:
          existing.ownerId === auth.user.id
            ? "ACCESS_DENIED_RBAC"
            : "ACCESS_DENIED_IDOR",
        severity: "MEDIUM",
        actor: auth.user.id,
        sourceIp,
        path: instance,
        method: "DELETE",
        statusCode: 403,
        outcome: "DENIED",
        details: { targetDocId: idResult.id, role: auth.user.role },
      });
      return forbiddenProblem(
        instance,
        "Anda tidak memiliki izin untuk menghapus dokumen ini."
      );
    }

    await db.document.delete({
      where: { id: idResult.id },
    });

    revalidateTag("document", "max");

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    const code = getPrismaErrorCode(error);
    if (code === "P2025") {
      return notFoundProblem(idResult.id, instance);
    }
    if (code === "P2003") {
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/conflict",
        title: "Conflict",
        status: 409,
        detail: `Dokumen dengan ID '${idResult.id}' tidak dapat dihapus karena masih direferensikan oleh data lain.`,
        instance,
      });
    }

    console.error(`[DELETE /api/v1/documents/${idResult.id}] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal menghapus dokumen.",
      instance,
    });
  }
}
