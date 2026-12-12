import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function proxy(request: NextRequest) {
  if (!MUTATING_METHODS.has(request.method)) {
    return NextResponse.next();
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const requestOrigin = origin ?? referer;

  if (requestOrigin) {
    try {
      if (new URL(requestOrigin).origin === request.nextUrl.origin) {
        return NextResponse.next();
      }
    } catch {
      // Reject malformed origins.
    }
  }

  return NextResponse.json(
    { error: "Asal permintaan tidak diizinkan" },
    { status: 403 },
  );
}

export const config = {
  matcher: ["/api/:path*"],
};
