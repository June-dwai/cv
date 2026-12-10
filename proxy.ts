import { NextResponse } from "next/server";

export function proxy() {
  if (process.env.VERCEL_ENV === "preview") {
    return new Response("Admin access is disabled on previews.", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }

  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
