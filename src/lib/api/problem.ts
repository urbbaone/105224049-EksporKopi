// src/lib/api/problem.ts
// Helper RFC 9457 Problem Details (application/problem+json) untuk API v1

import { NextRequest, NextResponse } from "next/server";
import type { ZodError } from "zod";
import { documentIdParamSchema } from "./document-schema";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

export interface ProblemFieldError {
  field: string;
  message: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: ProblemFieldError[];
}

/** Membuat NextResponse berformat RFC 9457 dengan Content-Type application/problem+json */
export function problemResponse(problem: ProblemDetails): NextResponse<ProblemDetails> {
  return NextResponse.json(problem, {
    status: problem.status,
    headers: {
      "Content-Type": PROBLEM_CONTENT_TYPE,
    },
  });
}

/** Helper error validasi isi (HTTP 422 Unprocessable Content) dari ZodError */
export function validationProblem(
  error: ZodError,
  instance?: string,
  detail = "Data permintaan tidak valid. Periksa kembali field yang dikirim."
): NextResponse<ProblemDetails> {
  const errors: ProblemFieldError[] = error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "_root",
    message: issue.message,
  }));

  return problemResponse({
    type: "https://api.nusantara-coffee.local/problems/validation-error",
    title: "Unprocessable Content",
    status: 422,
    detail,
    ...(instance ? { instance } : {}),
    errors,
  });
}

/** Helper error JSON rusak / tidak valid (HTTP 400 Bad Request) */
export function invalidJsonProblem(
  instance?: string,
  detail = "Body permintaan bukan JSON yang valid atau struktur objek JSON rusak."
): NextResponse<ProblemDetails> {
  return problemResponse({
    type: "https://api.nusantara-coffee.local/problems/invalid-json",
    title: "Bad Request",
    status: 400,
    detail,
    ...(instance ? { instance } : {}),
  });
}

/**
 * Mem-parse body JSON dari NextRequest dengan aman.
 * Mengembalikan Problem Details 400 jika JSON rusak atau bukan objek JSON.
 */
export async function parseJsonBody(
  request: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse<ProblemDetails> }> {
  const instance = request.nextUrl.pathname;
  try {
    const rawText = await request.text();
    if (!rawText.trim()) {
      return {
        ok: false,
        response: invalidJsonProblem(instance, "Body permintaan JSON tidak boleh kosong."),
      };
    }

    const parsed: unknown = JSON.parse(rawText);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {
        ok: false,
        response: invalidJsonProblem(instance, "Body permintaan harus berupa objek JSON."),
      };
    }

    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      response: invalidJsonProblem(instance),
    };
  }
}

/**
 * Membaca dan memvalidasi path parameter `id` (Next.js App Router Promise params).
 * Mengembalikan Problem Details 400 jika format ID tidak valid.
 */
export async function readDocumentId(
  params: Promise<{ id: string }>,
  instance?: string
): Promise<{ ok: true; id: string } | { ok: false; response: NextResponse<ProblemDetails> }> {
  const resolved = await params;
  const parsed = documentIdParamSchema.safeParse(resolved);

  if (!parsed.success) {
    return {
      ok: false,
      response: problemResponse({
        type: "https://api.nusantara-coffee.local/problems/invalid-id",
        title: "Bad Request",
        status: 400,
        detail: parsed.error.issues[0]?.message ?? "Parameter ID dokumen tidak valid.",
        ...(instance ? { instance } : {}),
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.length > 0 ? issue.path.join(".") : "id",
          message: issue.message,
        })),
      }),
    };
  }

  return { ok: true, id: parsed.data.id };
}
