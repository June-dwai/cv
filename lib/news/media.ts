import { fileTypeFromBuffer } from "file-type";

export const allowedMedia = {
  "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp",
  "image/avif": "avif", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
} as const;

export async function inspectMedia(file: File) {
  if (!Object.hasOwn(allowedMedia, file.type) || file.size === 0) return null;
  const detected = await fileTypeFromBuffer(new Uint8Array(await file.slice(0, 128 * 1024).arrayBuffer())).catch(() => undefined);
  if (!detected || detected.mime !== file.type || !Object.hasOwn(allowedMedia, detected.mime)) return null;
  const mime = detected.mime as keyof typeof allowedMedia;
  return { mime, extension: allowedMedia[mime] };
}
