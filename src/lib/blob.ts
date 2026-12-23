import { del } from "@vercel/blob";

export const MAX_AVATAR_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export function isVercelBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.endsWith(".public.blob.vercel-storage.com") ||
      parsed.hostname.endsWith(".private.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

export function toBlobProxyUrl(pathname: string): string {
  return `/api/blob/${pathname.replace(/^\/+/, "")}`;
}

export async function deleteBlobAsset(urlOrKey?: string | null): Promise<void> {
  if (!urlOrKey || urlOrKey.startsWith("/")) return;
  if (!isVercelBlobUrl(urlOrKey)) return;
  await del(urlOrKey);
}
