// app/api/v1/keys/route.ts
// Endpoint manajemen kunci publik (GET list, POST generate key pair) — Bagian B

import { NextRequest, NextResponse } from "next/server";
import { createKeySchema } from "@/src/lib/api/crypto-schema";
import {
  parseJsonBody,
  problemResponse,
  validationProblem,
} from "@/src/lib/api/problem";
import { forbiddenProblem, requireAuth } from "@/src/lib/auth/rbac";
import { generateKeyPair, listPublicKeys } from "@/src/lib/crypto/key-manager";

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const keys = await listPublicKeys();
  return NextResponse.json({ data: keys }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = createKeySchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

  const { purpose, expiresInDays } = parsed.data;

  // Kunci SIGNING hanya boleh dibangkitkan oleh VERIFIER atau ADMIN
  if (
    purpose === "SIGNING" &&
    auth.user.role !== "VERIFIER" &&
    auth.user.role !== "ADMIN"
  ) {
    return forbiddenProblem(
      instance,
      "Hanya peran VERIFIER atau ADMIN yang berwenang membangkitkan kunci penandatangan."
    );
  }

  try {
    const created = await generateKeyPair({
      purpose,
      ownerId: auth.user.id,
      expiresInDays: expiresInDays ?? 90,
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/v1/keys] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal membangkitkan pasangan kunci baru.",
      instance,
    });
  }
}
