// app/api/v1/documents/route.ts
// Route Handler API v1 untuk koleksi Document: GET (list + filter + pagination) & POST (create)

import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import db from "@/src/lib/db";
import type { Prisma } from "@/src/generated/prisma/client";
import {
  createDocumentV1Schema,
  documentQueryV1Schema,
} from "@/src/lib/api/document-schema";
import {
  parseJsonBody,
  problemResponse,
  validationProblem,
} from "@/src/lib/api/problem";
import { requireAuth } from "@/src/lib/auth/rbac";
import {
  detectSuspiciousPattern,
  recordSecurityEvent,
} from "@/src/lib/security/detector";
import { extractClientIp } from "@/src/lib/security/logger";

/**
 * GET /api/v1/documents
 * Mengambil koleksi dokumen dengan validasi query Zod, filter model Document,
 * paginasi, dan total metadata melalui transaksi Prisma.
 * Peran EXPORTER hanya melihat dokumen miliknya; VERIFIER dan ADMIN melihat semua.
 */
export async function GET(request: NextRequest) {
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

  const rawQuery = Object.fromEntries(request.nextUrl.searchParams.entries());
  const combinedQueryValues = Object.values(rawQuery).join(" ");
  const suspiciousPattern = detectSuspiciousPattern(combinedQueryValues);
  if (suspiciousPattern) {
    recordSecurityEvent({
      eventType: "SUSPICIOUS_PAYLOAD",
      severity: "HIGH",
      actor: auth.user.id,
      sourceIp,
      path: instance,
      method: "GET",
      statusCode: 400,
      outcome: "DENIED",
      details: { pattern: suspiciousPattern },
    });
  }

  const parsedQuery = documentQueryV1Schema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    recordSecurityEvent({
      eventType: "VALIDATION_FAILED",
      severity: "LOW",
      actor: auth.user.id,
      sourceIp,
      path: instance,
      method: "GET",
      statusCode: 400,
      outcome: "DENIED",
    });
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/invalid-query",
      title: "Bad Request",
      status: 400,
      detail: "Parameter query tidak valid.",
      instance,
      errors: parsedQuery.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : "_query",
        message: issue.message,
      })),
    });
  }

  const { page, limit, status, type, grade, origin, q, sortBy, sortOrder } =
    parsedQuery.data;

  const where: Prisma.DocumentWhereInput = {
    ...(auth.user.role === "EXPORTER" ? { ownerId: auth.user.id } : {}),
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(grade ? { grade } : {}),
    ...(origin ? { origin: { contains: origin, mode: "insensitive" } } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { origin: { contains: q, mode: "insensitive" } },
            { uploader: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;

  try {
    const [documents, total] = await db.$transaction([
      db.document.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      db.document.count({ where }),
    ]);

    return NextResponse.json(
      {
        data: documents,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[GET /api/v1/documents] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal mengambil daftar dokumen.",
      instance,
    });
  }
}

/**
 * POST /api/v1/documents
 * Membuat dokumen ekspor baru dengan parsing JSON aman, validasi Zod (422),
 * dan mengembalikan status 201 beserta header Location.
 */
export async function POST(request: NextRequest) {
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
      method: "POST",
      statusCode: 401,
      outcome: "DENIED",
    });
    return auth.response;
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = createDocumentV1Schema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  const { title, type, status, origin, grade, uploader, notes, sizeKB } =
    parsedBody.data;

  // EXPORTER tidak dapat menetapkan status Verified/Rejected sendiri saat membuat dokumen.
  const effectiveStatus =
    auth.user.role === "EXPORTER" ? "Pending" : (status ?? "Pending");

  try {
    const document = await db.document.create({
      data: {
        title,
        type,
        status: effectiveStatus,
        origin,
        grade,
        uploader,
        notes: notes ?? null,
        sizeKB: sizeKB ?? 0,
        ownerId: auth.user.id,
      },
    });

    revalidateTag("document", "max");

    recordSecurityEvent({
      eventType: "DOC_CREATED",
      severity: "INFO",
      actor: auth.user.id,
      sourceIp,
      path: instance,
      method: "POST",
      statusCode: 201,
      outcome: "SUCCESS",
      details: { documentId: document.id, role: auth.user.role },
    });

    return NextResponse.json(
      { data: document },
      {
        status: 201,
        headers: {
          Location: `/api/v1/documents/${document.id}`,
        },
      }
    );
  } catch (error) {
    console.error("[POST /api/v1/documents] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal menyimpan dokumen baru.",
      instance,
    });
  }
}
