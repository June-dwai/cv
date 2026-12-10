import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { inspectMedia } from "@/lib/news/media";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (Number(request.headers.get("content-length")) > 51 * 1024 * 1024) {
    return NextResponse.json({ error: "파일이 너무 큽니다." }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "업로드할 파일이 없습니다." }, { status: 400 });
  if (file.size > (file.type.startsWith("video/") ? 50 : 10) * 1024 * 1024) {
    return NextResponse.json({ error: "이미지는 10MB, 영상은 50MB까지 업로드할 수 있습니다." }, { status: 413 });
  }
  const media = await inspectMedia(file);
  if (!media) return NextResponse.json({ error: "지원하는 이미지·영상 형식과 파일 내용이 일치해야 합니다." }, { status: 415 });
  const pathname = `news/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${media.extension}`;
  const blob = await put(pathname, file, { access: "public", addRandomSuffix: false, contentType: media.mime });
  return NextResponse.json({ url: blob.url, pathname: blob.pathname, contentType: media.mime });
}
