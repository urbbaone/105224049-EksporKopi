// app/api/v1/packages/seal/route.ts
// Endpoint enkripsi hibrida (X25519 + HKDF-SHA256 + AES-256-GCM) paket ekspor rahasia — Bagian B

import { NextRequest, NextResponse } from "next/server";
import { sealPackageSchema } from "@/src/lib/api/crypto-schema";
import {
  parseJsonBody,
  problemResponse,
  validationProblem,
} from "@/src/lib/api/problem";
import { requireAuth } from "@/src/lib/auth/rbac";
import { sealExportPackage } from "@/src/lib/crypto/hybrid";
import { KeyManagementError } from "@/src/lib/crypto/key-manager";

export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = sealPackageSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

  try {
    const envelope = await sealExportPackage(parsed.data);
    return NextResponse.json({ data: envelope }, { status: 200 });
  } catch (error) {
    if (error instanceof KeyManagementError) {
      const status = error.code === "KEY_NOT_FOUND" ? 404 : 400;
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/key-error",
        title: status === 404 ? "Not Found" : "Bad Request",
        status,
        detail: error.message,
        instance,
      });
    }
    console.error("[POST /api/v1/packages/seal] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal menyegel paket ekspor.",
      instance,
    });
  }
}
