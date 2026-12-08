// app/api/v1/auth/register/route.ts
// Registrasi pengguna baru (role selalu EXPORTER untuk mencegah privilege escalation).

import { NextRequest, NextResponse } from "next/server";
import db from "@/src/lib/db";
import { registerSchema } from "@/src/lib/api/auth-schema";
import { parseJsonBody, problemResponse, validationProblem } from "@/src/lib/api/problem";
import { hashPassword } from "@/src/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/src/lib/auth/session";
import { maskEmail } from "@/src/lib/security/data-protection";
import { recordSecurityEvent } from "@/src/lib/security/detector";
import { extractClientIp } from "@/src/lib/security/logger";

export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = registerSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

  const { name, email, password } = parsed.data;
  const sourceIp = extractClientIp(request);

  try {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      recordSecurityEvent({
        eventType: "AUTH_REGISTER_CONFLICT",
        severity: "LOW",
        actor: maskEmail(email),
        sourceIp,
        path: instance,
        method: "POST",
        statusCode: 409,
        outcome: "DENIED",
      });
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/conflict",
        title: "Conflict",
        status: 409,
        detail: "Email sudah terdaftar.",
        instance,
      });
    }

    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        role: "EXPORTER", // Selalu EXPORTER; abaikan input role dari klien
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    const token = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json({ data: user }, { status: 201 });
    setSessionCookie(response, token);
    recordSecurityEvent({
      eventType: "AUTH_REGISTER_SUCCESS",
      severity: "INFO",
      actor: user.id,
      sourceIp,
      path: instance,
      method: "POST",
      statusCode: 201,
      outcome: "SUCCESS",
      details: { role: user.role },
    });
    return response;
  } catch (error) {
    console.error("[POST /api/v1/auth/register] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal mendaftarkan pengguna.",
      instance,
    });
  }
}
