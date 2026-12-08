import { NextRequest, NextResponse } from "next/server";

// Presence and role routing only. The signature is verified by the API routes, which are what guard the data.
const OPEN = ["/login", "/api/login", "/_next", "/favicon"];
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (OPEN.some((p) => pathname.startsWith(p)) || pathname.endsWith(".geojson")) return NextResponse.next();
  const id = req.cookies.get("shajar-session")?.value?.split(".")[0];
  if (!id) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "login required" }, { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  const farmer = ["kotri", "farmerb", "farmerc"].includes(id);
  if (!pathname.startsWith("/api/") && !pathname.startsWith("/check")) {
    if (farmer && pathname !== "/farmer") return NextResponse.redirect(new URL("/farmer", req.url));
    if (!farmer && pathname.startsWith("/farmer")) return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
