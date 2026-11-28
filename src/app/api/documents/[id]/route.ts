import { NextResponse, type NextRequest } from "next/server";
import { documentDownloadUrl } from "@/lib/data";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) return new NextResponse("Not found", { status: 404 });
  const url = await documentDownloadUrl(slug, id);
  if (!url) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(url);
}
