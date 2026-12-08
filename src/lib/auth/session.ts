// src/lib/auth/session.ts
// Manajemen sesi berbasis token bertanda tangan HMAC-SHA256 dalam cookie HttpOnly.

import "server-only";

import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { hmacSha256, verifyHmac } from "@/src/lib/crypto/hash";

export const SESSION_COOKIE_NAME = "nce_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 jam

export type UserRole = "EXPORTER" | "VERIFIER" | "ADMIN";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

interface SessionPayload extends SessionUser {
  iat: number;
  exp: number;
}

const DEV_FALLBACK_SECRET = "dev-only-insecure-session-secret-change-me";

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET wajib disetel (minimal 32 karakter) pada lingkungan produksi."
    );
  }
  return secret && secret.length > 0 ? secret : DEV_FALLBACK_SECRET;
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

/**
 * Membuat token sesi bertanda tangan HMAC-SHA256.
 */
export function createSessionToken(
  user: SessionUser,
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: now,
    exp: now + ttlSeconds,
  };

  const encoded = encodeBase64Url(JSON.stringify(payload));
  const signature = hmacSha256(encoded, getSessionSecret());
  return `${encoded}.${signature}`;
}

/**
 * Memverifikasi tanda tangan dan masa berlaku token sesi secara constant-time.
 */
export function verifySessionToken(token: string): SessionUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  if (!verifyHmac(encoded, getSessionSecret(), signature)) {
    return null;
  }

  try {
    const parsed = JSON.parse(decodeBase64Url(encoded)) as Partial<SessionPayload>;
    const now = Math.floor(Date.now() / 1000);

    if (
      typeof parsed.id !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.role !== "EXPORTER" &&
        parsed.role !== "VERIFIER" &&
        parsed.role !== "ADMIN") ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }

    return {
      id: parsed.id,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

/**
 * Mengambil sesi terverifikasi dari NextRequest (cookie HttpOnly atau Bearer token).
 */
export function getSessionFromRequest(request: NextRequest): SessionUser | null {
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (cookieToken) {
    return verifySessionToken(cookieToken);
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    return verifySessionToken(bearerToken);
  }

  return null;
}

/**
 * Mengambil sesi terverifikasi di Server Components dan Server Actions.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Menetapkan cookie sesi HttpOnly pada NextResponse.
 */
export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * Menghapus cookie sesi dari NextResponse.
 */
export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}
