import { NextResponse } from "next/server";
import { get } from "@vercel/blob";

/**
 * GET /api/blob/[...pathname]
 * Safely streams doctor avatars from Private Vercel Blob with 1-year immutable cache.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ pathname: string[] }> },
) {
  try {
    const { pathname: segments } = await context.params;
    const pathname = segments.join("/");

    if (!pathname || pathname.includes("..")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    if (!pathname.startsWith("doctors/")) {
      return NextResponse.json({ error: "Forbidden path" }, { status: 403 });
    }

    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("[Clinic Blob Proxy GET]", error);
    return NextResponse.json(
      { error: "Failed to load image" },
      { status: 500 },
    );
  }
}
