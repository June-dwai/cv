export function trustedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (process.env.VERCEL || process.env.VERCEL_ENV === "production") {
    return origin === "https://junhokang.com" ? origin : null;
  }
  // Local WebAuthn is deliberately limited to the browser's localhost secure context.
  const local = new URL(request.url);
  return local.hostname === "localhost" && origin === local.origin ? origin : null;
}
