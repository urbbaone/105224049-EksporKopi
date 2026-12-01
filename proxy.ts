import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, negotiateLocale } from "@/src/i18n/config";

// Old Indonesian route names that now live under new paths.
const renamed: Record<string, string> = {
  "/katalog": "/origins",
  "/tentang": "/about",
};

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/")[1] ?? "";
  if (hasLocale(first)) return;

  const locale = negotiateLocale(request.headers.get("accept-language"));
  const target = renamed[pathname] ?? pathname;
  request.nextUrl.pathname = target === "/" ? `/${locale}` : `/${locale}${target}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Skip API routes, Next internals and files with an extension (favicon.ico, images).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
