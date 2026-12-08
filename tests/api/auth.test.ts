import { vi, describe, it, expect, beforeEach, afterAll } from "vitest";

vi.mock("server-only", () => ({}));

import { NextRequest } from "next/server";
import db from "@/src/lib/db";
import { POST as registerPOST } from "@/app/api/v1/auth/register/route";
import { POST as loginPOST } from "@/app/api/v1/auth/login/route";
import { POST as logoutPOST } from "@/app/api/v1/auth/logout/route";
import { GET as meGET } from "@/app/api/v1/auth/me/route";
import { SESSION_COOKIE_NAME } from "@/src/lib/auth/session";

function makeJsonRequest(url: string, body: unknown, headers?: Record<string, string>) {
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  } as never);
}

describe("API /api/v1/auth/*", () => {
  beforeEach(async () => {
    await db.document.deleteMany();
    await db.user.deleteMany();
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it("POST /register membuat pengguna baru dengan role EXPORTER dan cookie sesi HttpOnly", async () => {
    const res = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/register", {
        name: "Eksportir Sintetis",
        email: "eksportir@sintetis.test",
        password: "PasswordAman123!",
        role: "ADMIN", // Harus diabaikan oleh server (mass-assignment prevention)
      })
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data).toMatchObject({
      name: "Eksportir Sintetis",
      email: "eksportir@sintetis.test",
      role: "EXPORTER",
    });
    expect(body.data.passwordHash).toBeUndefined();

    const cookie = res.cookies.get(SESSION_COOKIE_NAME);
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
  });

  it("POST /register menolak email duplikat dengan 409 RFC 9457 Problem Details", async () => {
    await registerPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/register", {
        name: "User Satu",
        email: "dup@sintetis.test",
        password: "PasswordAman123!",
      })
    );

    const res = await registerPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/register", {
        name: "User Dua",
        email: "dup@sintetis.test",
        password: "PasswordAman123!",
      })
    );

    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("POST /login berhasil dengan kredensial valid dan GET /me mengembalikan profil sesi", async () => {
    await registerPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/register", {
        name: "Login Test",
        email: "login@sintetis.test",
        password: "PasswordAman123!",
      })
    );

    const loginRes = await loginPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/login", {
        email: "login@sintetis.test",
        password: "PasswordAman123!",
      })
    );

    expect(loginRes.status).toBe(200);
    const sessionCookie = loginRes.cookies.get(SESSION_COOKIE_NAME)?.value;
    expect(sessionCookie).toBeTruthy();

    const meReq = new NextRequest(new URL("http://localhost:3000/api/v1/auth/me"), {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${sessionCookie}` },
    } as never);
    const meRes = await meGET(meReq);
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.data).toMatchObject({
      email: "login@sintetis.test",
      role: "EXPORTER",
    });
  });

  it("POST /login menolak kata sandi salah dengan 401 tanpa membocorkan detail sensitif", async () => {
    await registerPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/register", {
        name: "Wrong Pass",
        email: "wrong@sintetis.test",
        password: "PasswordAman123!",
      })
    );

    const res = await loginPOST(
      makeJsonRequest("http://localhost:3000/api/v1/auth/login", {
        email: "wrong@sintetis.test",
        password: "SalahPassword!",
      })
    );

    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const body = await res.json();
    expect(body.detail).toBe("Email atau kata sandi tidak valid.");
  });

  it("POST /logout menghapus cookie sesi", async () => {
    const res = await logoutPOST();
    expect(res.status).toBe(200);
    const cookie = res.cookies.get(SESSION_COOKIE_NAME);
    expect(cookie?.value).toBe("");
    expect(cookie?.maxAge).toBe(0);
  });
});
