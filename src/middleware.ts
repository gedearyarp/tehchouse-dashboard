import { NextResponse, type NextRequest } from "next/server";
import { STUDIO_COOKIE, isStudioToken } from "@/lib/studio-auth";

/** Internal pages: the studio home, every workspace's /dev page, and team document downloads. */
function isInternal(pathname: string): boolean {
  if (pathname === "/") return true;
  if (/^\/[^/]+\/dev\/?$/.test(pathname)) return true;
  if (pathname.startsWith("/api/documents/")) return true;
  return false;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (!isInternal(pathname)) return NextResponse.next();
  if (await isStudioToken(req.cookies.get(STUDIO_COOKIE)?.value)) return NextResponse.next();

  if (req.method !== "GET" || pathname.startsWith("/api/")) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/:slug/dev", "/api/documents/:path*"],
};
