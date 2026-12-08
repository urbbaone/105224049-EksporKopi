// app/api/v1/keys/[keyId]/revoke/route.ts
// Endpoint pencabutan kunci kriptografi (revocation) — Bagian B

import { NextRequest, NextResponse } from "next/server";
import { revokeKeySchema } from "@/src/lib/api/crypto-schema";
import {
  parseJsonBody,
  problemResponse,
  validationProblem,
} from "@/src/lib/api/problem";
import { forbiddenProblem, requireAuth } from "@/src/lib/auth/rbac";
import { getPublicKey, revokeKey } from "@/src/lib/crypto/key-manager";

type RouteContext = { params: Promise<{ keyId: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const instance = request.nextUrl.pathname;
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = revokeKeySchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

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
  const isAdmin = auth.user.role === "ADMIN";
  if (!isOwner && !isAdmin) {
    return forbiddenProblem(
      instance,
      "Hanya pemilik kunci atau ADMIN yang dapat mencabut kunci ini."
    );
  }

  const revoked = await revokeKey(keyId, parsed.data.reason);
  return NextResponse.json({ data: revoked }, { status: 200 });
}
