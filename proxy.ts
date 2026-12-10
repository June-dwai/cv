import { NextResponse, type NextRequest } from "next/server";
import { trustedOrigin } from "./lib/admin-origin";

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const admin = /^\/(?:api\/)?admin(?:\/|$)/.test(path);
  if (admin && process.env.VERCEL_ENV === "preview") {
    return new Response("Admin access is disabled on previews.", { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  if (process.env.VERCEL_ENV === "production" && /^\/admin(?:\/|$)/.test(path)
      && request.nextUrl.hostname === "www.junhokang.com" && ["GET", "HEAD"].includes(request.method)) {
    const canonical = new URL(request.nextUrl.pathname, "https://junhokang.com");
    return NextResponse.redirect(canonical, 307);
  }
  if (path.startsWith("/api/admin/") && !["GET", "HEAD"].includes(request.method) && !trustedOrigin(request)) {
    return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'", "img-src 'self' https: data: blob:", "media-src 'self' https: blob:",
    "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'none'",
    "frame-src 'none'", "frame-ancestors 'none'", "form-action 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|files/|favicon.ico).*)"] };
