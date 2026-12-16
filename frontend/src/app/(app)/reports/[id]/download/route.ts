import { NextResponse, type NextRequest } from "next/server";

import { openReportDownload } from "@/lib/reports";
import { destroySession, getSessionToken } from "@/lib/session";

function redirectTo(request: NextRequest, pathname: string): NextResponse {
  return NextResponse.redirect(new URL(pathname, request.url));
}

/**
 * Authenticated CSV download proxy. The browser only knows this same-origin
 * route; the JWT stays in the httpOnly cookie and is attached server-to-server
 * when streaming the completed file from Spring Boot.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id)) {
    return redirectTo(request, "/reports?error=not-found");
  }

  const token = await getSessionToken();
  if (!token) {
    return redirectTo(request, "/login");
  }

  let upstream: Response;
  try {
    upstream = await openReportDownload(Number(id), token);
  } catch {
    return redirectTo(request, "/reports?error=unavailable");
  }

  const failure =
    upstream.status === 401
      ? "unauthorized"
      : upstream.status === 404
        ? "not-found"
        : upstream.status === 409
          ? "not-ready"
          : !upstream.ok || !upstream.body
            ? "failed"
            : null;

  if (failure) {
    // Release the unread error body without awaiting cancellation: Next's
    // patched fetch can leave the cancel promise pending, which would stall
    // the redirect response.
    upstream.body?.cancel().catch(() => {});
    if (failure === "unauthorized") {
      await destroySession();
      return redirectTo(request, "/login");
    }
    return redirectTo(request, `/reports?error=${failure}`);
  }

  const headers = new Headers({
    "Content-Type": upstream.headers.get("content-type") ?? "text/csv; charset=UTF-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) {
    headers.set("Content-Disposition", disposition);
  }

  return new NextResponse(upstream.body, { status: 200, headers });
}
