// src/lib/auth/rbac.ts
// Kontrol akses berbasis peran (RBAC) dan kepemilikan objek (IDOR prevention).

import type { NextRequest, NextResponse } from "next/server";
import { problemResponse, type ProblemDetails } from "@/src/lib/api/problem";
import {
  getSessionFromRequest,
  type SessionUser,
  type UserRole,
} from "./session";

export function unauthorizedProblem(
  instance?: string,
  detail = "Autentikasi diperlukan. Silakan masuk untuk mengakses sumber daya ini."
): NextResponse<ProblemDetails> {
  return problemResponse({
    type: "https://api.nusantara-coffee.local/problems/unauthorized",
    title: "Unauthorized",
    status: 401,
    detail,
    ...(instance ? { instance } : {}),
  });
}

export function forbiddenProblem(
  instance?: string,
  detail = "Anda tidak memiliki izin untuk melakukan tindakan ini."
): NextResponse<ProblemDetails> {
  return problemResponse({
    type: "https://api.nusantara-coffee.local/problems/forbidden",
    title: "Forbidden",
    status: 403,
    detail,
    ...(instance ? { instance } : {}),
  });
}

/**
 * Memastikan request memiliki sesi yang valid; jika tidak, mengembalikan 401 Problem Details.
 */
export function requireAuth(
  request: NextRequest
):
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse<ProblemDetails> } {
  const user = getSessionFromRequest(request);
  if (!user) {
    return {
      ok: false,
      response: unauthorizedProblem(request.nextUrl.pathname),
    };
  }
  return { ok: true, user };
}

/**
 * Memeriksa apakah peran pengguna termasuk dalam daftar peran yang diizinkan.
 */
export function requireRole(
  user: SessionUser,
  allowedRoles: readonly UserRole[],
  instance?: string
): NextResponse<ProblemDetails> | null {
  if (!allowedRoles.includes(user.role)) {
    return forbiddenProblem(
      instance,
      "Peran akun Anda tidak memiliki kewenangan untuk mengakses sumber daya ini."
    );
  }
  return null;
}

export interface OwnedDocument {
  ownerId: string | null;
}

/**
 * Hanya pemilik dokumen, VERIFIER, atau ADMIN yang boleh membaca detail dokumen.
 */
export function canReadDocument(user: SessionUser, doc: OwnedDocument): boolean {
  if (user.role === "ADMIN" || user.role === "VERIFIER") {
    return true;
  }
  return doc.ownerId !== null && doc.ownerId === user.id;
}

/**
 * Aturan pembaruan dokumen:
 * - ADMIN: dapat memperbarui seluruh field.
 * - VERIFIER: dapat memperbarui status verifikasi & catatan dokumen.
 * - EXPORTER: hanya dapat memperbarui dokumen miliknya sendiri dan TIDAK boleh mengubah status.
 */
export function canUpdateDocument(
  user: SessionUser,
  doc: OwnedDocument,
  updates: { status?: string }
): { allowed: true } | { allowed: false; reason: string } {
  if (user.role === "ADMIN") {
    return { allowed: true };
  }

  if (user.role === "VERIFIER") {
    return { allowed: true };
  }

  // Peran EXPORTER
  if (doc.ownerId === null || doc.ownerId !== user.id) {
    return {
      allowed: false,
      reason: "Anda tidak memiliki izin untuk mengubah dokumen milik pengguna lain.",
    };
  }

  if (updates.status !== undefined) {
    return {
      allowed: false,
      reason: "Hanya peran VERIFIER atau ADMIN yang berwenang mengubah status verifikasi dokumen.",
    };
  }

  return { allowed: true };
}

/**
 * Hanya pemilik dokumen atau ADMIN yang berhak menghapus dokumen.
 */
export function canDeleteDocument(user: SessionUser, doc: OwnedDocument): boolean {
  if (user.role === "ADMIN") {
    return true;
  }
  if (user.role === "EXPORTER") {
    return doc.ownerId !== null && doc.ownerId === user.id;
  }
  return false;
}
