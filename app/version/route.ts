export const dynamic = "force-dynamic";

export function GET() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  const headers = new Headers({ "Cache-Control": "no-store" });

  if (!commit || !/^[a-f0-9]{40}$/.test(commit)) {
    return new Response("Deployment commit unavailable", { status: 503, headers });
  }

  headers.set("Location", `https://github.com/June-dwai/cv/tree/${commit}`);
  return new Response(null, { status: 307, headers });
}
