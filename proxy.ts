import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, negotiateLocale } from "@/src/i18n/config";

// Old Indonesian route names that now live under new paths.
const renamed: Record<string, string> = {
  "/katalog": "/origins",
  "/tentang": "/about",
};

const PROTECTED_PREFIXES = ["/dashboard", "/documents", "/upload", "/unggah"];
const SESSION_COOKIE_NAME = "nce_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segments = pathname.split("/");
  const first = segments[1] ?? "";

  if (!hasLocale(first)) {
    const locale = negotiateLocale(request.headers.get("accept-language"));
    const target = renamed[pathname] ?? pathname;
    request.nextUrl.pathname = target === "/" ? `/${locale}` : `/${locale}${target}`;
    return NextResponse.redirect(request.nextUrl);
  }

  // Periksa keberadaan cookie sesi untuk rute operasional terproteksi
  const restPath = `/${segments.slice(2).join("/")}`;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => restPath === prefix || restPath.startsWith(`${prefix}/`)
  );

  if (isProtected) {
    const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!hasSessionCookie) {
      const loginUrl = new URL(`/${first}/login`, request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }
}

export const config = {
  // Skip API routes, Next internals and files with an extension (favicon.ico, images).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
