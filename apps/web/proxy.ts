import { NextResponse, type NextRequest } from "next/server";

/**
 * Maintenance switch: set MAINTENANCE_UNTIL (an ISO time) and every page shows the dry dock page
 * until it is unset. API routes keep answering.
 */
export function proxy(req: NextRequest) {
  if (!process.env.MAINTENANCE_UNTIL) return NextResponse.next();
  return NextResponse.rewrite(new URL("/maintenance", req.url));
}

export const config = {
  matcher: ["/((?!api|_next|maintenance|favicon.ico|system).*)"],
};
