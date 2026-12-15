import "server-only";

import { BACKEND_API_URL } from "@/lib/server/backend-url";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext): Promise<Response> {
  if (!BACKEND_API_URL) {
    return Response.json({ detail: "Backend is not configured." }, { status: 503 });
  }

  const { path } = await context.params;
  const target = new URL(`/api/v1/${path.map((segment) => encodeURIComponent(segment)).join("/")}`, BACKEND_API_URL);
  target.search = new URL(request.url).search;

  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("connection");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  let response: Response;
  try {
    response = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
    });
  } catch (error) {
    console.error("[backend-proxy] upstream request failed", {
      method: request.method,
      path: path.join("/"),
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return Response.json({ detail: "Backend unavailable." }, { status: 503 });
  }

  const responseHeaders = new Headers(response.headers);
  responseHeaders.delete("content-encoding");
  responseHeaders.delete("content-length");

  const setCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];
  const fallbackCookie =
    setCookies.length === 0 ? response.headers.get("set-cookie") : null;
  const cookiesToRewrite =
    setCookies.length > 0 ? setCookies : fallbackCookie ? [fallbackCookie] : [];

  if (cookiesToRewrite.length > 0) {
    responseHeaders.delete("set-cookie");
    for (const cookie of cookiesToRewrite) {
      responseHeaders.append(
        "set-cookie",
        cookie.replace(/Path=\/api\/v1\/auth/gi, "Path=/api/backend/auth"),
      );
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
