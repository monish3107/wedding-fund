import { NextResponse } from "next/server";
import { getQrImage } from "@/services/campaign";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const qr = await getQrImage();
    if (!qr) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(new Uint8Array(qr.data), {
      headers: {
        "Content-Type": qr.contentType,
        "Cache-Control": "public, max-age=3600",
        "Content-Security-Policy": "default-src 'none'",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Error", { status: 500 });
  }
}
