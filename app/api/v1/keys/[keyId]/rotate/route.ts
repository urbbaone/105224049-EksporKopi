// app/api/v1/keys/[keyId]/rotate/route.ts
// Endpoint rotasi kunci kriptografi — Bagian B

import { NextRequest, NextResponse } from "next/server";
import { problemResponse } from "@/src/lib/api/problem";
import { forbiddenProblem, requireAuth } from "@/src/lib/auth/rbac";
import {
  getPublicKey,
  KeyManagementError,
  rotateKey,
} from "@/src/lib/crypto/key-manager";

type RouteContext = { params: Promise<{ keyId: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const instance = request.nextUrl.pathname;
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const { keyId } = await params;
  const existing = await getPublicKey(keyId);
  if (!existing) {
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/not-found",
      title: "Not Found",
      status: 404,
      detail: `Kunci '${keyId}' tidak ditemukan.`,
      instance,
    });
  }

  const isOwner = existing.ownerId !== null && existing.ownerId === auth.user.id;
  const isAdminOrVerifier =
    auth.user.role === "ADMIN" ||
    (auth.user.role === "VERIFIER" && existing.purpose === "SIGNING");

  if (!isOwner && !isAdminOrVerifier) {
    return forbiddenProblem(
      instance,
      "Anda tidak memiliki izin untuk merotasi kunci ini."
    );
  }

  try {
    const result = await rotateKey(keyId, auth.user.id);
    return NextResponse.json({ data: result }, { status: 200 });
  } catch (error) {
    if (error instanceof KeyManagementError) {
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/key-error",
        title: "Conflict",
        status: 409,
        detail: error.message,
        instance,
      });
    }
    console.error(`[POST /api/v1/keys/${keyId}/rotate] Error:`, error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal merotasi kunci.",
      instance,
    });
  }
}
