// app/api/v1/auth/login/route.ts
// Autentikasi pengguna dan penerbitan cookie sesi HttpOnly bertanda tangan HMAC.

import { NextRequest, NextResponse } from "next/server";
import db from "@/src/lib/db";
import { loginSchema } from "@/src/lib/api/auth-schema";
import { parseJsonBody, problemResponse, validationProblem } from "@/src/lib/api/problem";
import { verifyStoredPassword } from "@/src/lib/auth/password";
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

  const parsed = loginSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationProblem(parsed.error, instance);
  }

  const { email, password } = parsed.data;
  const sourceIp = extractClientIp(request);

  try {
    const user = await db.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || !verifyStoredPassword(password, user.passwordHash)) {
      recordSecurityEvent({
        eventType: "AUTH_LOGIN_FAILED",
        severity: "MEDIUM",
        actor: maskEmail(email),
        sourceIp,
        path: instance,
        method: "POST",
        statusCode: 401,
        outcome: "DENIED",
        details: { reason: "invalid_credentials" },
      });
      return problemResponse({
        type: "https://api.nusantara-coffee.local/problems/invalid-credentials",
        title: "Unauthorized",
        status: 401,
        detail: "Email atau kata sandi tidak valid.",
        instance,
      });
    }

    recordSecurityEvent({
      eventType: "AUTH_LOGIN_SUCCESS",
      severity: "INFO",
      actor: user.id,
      sourceIp,
      path: instance,
      method: "POST",
      statusCode: 200,
      outcome: "SUCCESS",
      details: { role: user.role },
    });

    const token = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const response = NextResponse.json(
      {
        data: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { status: 200 }
    );
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error("[POST /api/v1/auth/login] Error:", error);
    return problemResponse({
      type: "https://api.nusantara-coffee.local/problems/internal-error",
      title: "Internal Server Error",
      status: 500,
      detail: "Gagal memproses autentikasi.",
      instance,
    });
  }
}
