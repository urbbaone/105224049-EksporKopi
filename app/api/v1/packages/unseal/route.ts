// app/api/v1/packages/unseal/route.ts
// Endpoint dekripsi hibrida paket ekspor rahasia (fail-closed) — Bagian B

import { NextRequest, NextResponse } from "next/server";
import { unsealPackageSchema } from "@/src/lib/api/crypto-schema";
import {
  parseJsonBody,
  problemResponse,
  validationProblem,
} from "@/src/lib/api/problem";
import { forbiddenProblem, requireAuth } from "@/src/lib/auth/rbac";
import { unsealExportPackage } from "@/src/lib/crypto/hybrid";
import { getPublicKey, KeyManagementError } from "@/src/lib/crypto/key-manager";

export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const auth = requireAuth(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = unsealPackageSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

  const keyRecord = await getPublicKey(parsed.data.envelope.recipientKeyId);
  if (!keyRecord) {
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/not-found",
      title: "Not Found",
      status: 404,
      detail: "Kunci penerima tidak ditemukan.",
      instance,
    });
  }

  // Hanya pemilik kunci penerima atau ADMIN yang berhak membuka segel paket
  if (
    auth.user.role !== "ADMIN" &&
    keyRecord.ownerId !== null &&
    keyRecord.ownerId !== auth.user.id
  ) {
    return forbiddenProblem(
      instance,
      "Anda tidak memiliki izin untuk membuka paket yang dienkripsi untuk kunci pengguna lain."
    );
  }

  try {
    const plaintext = await unsealExportPackage(parsed.data);
    return NextResponse.json({ data: { plaintext } }, { status: 200 });
  } catch (error) {
    if (error instanceof KeyManagementError) {
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/key-error",
        title: "Bad Request",
        status: 400,
        detail: error.message,
        instance,
      });
    }
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/unseal-failed",
      title: "Unprocessable Content",
      status: 422,
      detail:
        "Gagal membuka segel paket: autentikasi ciphertext atau konteks AAD tidak valid.",
      instance,
    });
  }
}
