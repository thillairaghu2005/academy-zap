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
  // The backend rate-limits by X-Forwarded-For, so never pass the browser's own list through.
  // ponytail: trusts x-real-ip or the last hop; with no reverse proxy a client can still spoof
  // it, which is why login is also limited per email.
  const clientIp =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (clientIp) headers.set("x-forwarded-for", clientIp);
  else headers.delete("x-forwarded-for");
  const body = request.method === "GET" ? undefined : await request.arrayBuffer();

  let response: Response;
  try {
    response = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
      // OAuth redirects belong to the browser, not the proxy.
      redirect: "manual",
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

  // Append one by one: joining several cookies into one header corrupts them.
  responseHeaders.delete("set-cookie");
  for (const cookie of response.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie.replace(/Path=\/api\/v1\/auth/gi, "Path=/api/backend/auth"));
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
