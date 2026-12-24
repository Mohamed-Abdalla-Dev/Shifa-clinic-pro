import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { z } from "zod";
import { AuthError, requireClinicStaff } from "@/lib/auth-guard";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  deleteBlobAsset,
  isVercelBlobUrl,
  MAX_AVATAR_SIZE_BYTES,
  toBlobProxyUrl,
} from "@/lib/blob";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const ALLOWED_SET = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

/**
 * POST /api/admin/upload-avatar
 * Staff-protected doctor portrait upload to Private Vercel Blob.
 * Automatically deletes `previousKey` when replacing an existing uploaded photo!
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireClinicStaff();

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_SET.has(file.type)) {
      return NextResponse.json(
        { error: "Unsupported image format" },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Avatar image must be under 4MB" },
        { status: 400 },
      );
    }

    const ext = MIME_TO_EXT[file.type] ?? "jpg";
    const blob = await put(`doctors/${Date.now()}.${ext}`, file, {
      access: "private",
      contentType: file.type,
      addRandomSuffix: true,
    });

    const previousKey = String(formData.get("previousKey") ?? "");
    if (previousKey && isVercelBlobUrl(previousKey)) {
      await deleteBlobAsset(previousKey).catch((err) => {
        console.error("[Avatar replace cleanup failed]", err);
      });
    }

    return NextResponse.json({
      url: toBlobProxyUrl(blob.pathname),
      key: blob.url,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error("[Avatar POST]", error);
    return NextResponse.json(
      { error: "Failed to upload avatar" },
      { status: 500 },
    );
  }
}

const deleteAvatarSchema = z.object({
  key: z.url("Invalid Blob URL").refine(isVercelBlobUrl, "Invalid Blob URL"),
});

export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    await requireClinicStaff();
    const body: unknown = await request.json();
    const parsed = deleteAvatarSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid Blob URL" }, { status: 400 });
    }

    await deleteBlobAsset(parsed.data.key);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Failed to delete avatar" },
      { status: 500 },
    );
  }
}
