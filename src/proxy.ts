import { NextResponse, type NextRequest } from "next/server";
import { resolveLocalizedPath } from "@/i18n/routing";

/** Sends visitors without a `/[lang]` prefix to their language (Accept-Language), e.g. `/` → `/pt`. */
export function proxy(request: NextRequest) {
  const target = resolveLocalizedPath(request.nextUrl.pathname, {
    acceptLanguage: request.headers.get("accept-language"),
  });
  if (!target) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = target;
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Vary", "Accept-Language");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Everything except the API, Next.js internals and files with an extension.
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
