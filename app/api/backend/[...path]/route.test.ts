import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("backend proxy route", () => {
  it("preserves and rewrites multiple Set-Cookie headers", async () => {
    vi.stubEnv("ZAPSTERS_API_URL", "https://api.example.test");

    const upstreamHeaders = new Headers();
    upstreamHeaders.append(
      "set-cookie",
      "zapsters_refresh=abc; Path=/api/v1/auth/refresh; HttpOnly; SameSite=Strict",
    );
    upstreamHeaders.append(
      "set-cookie",
      "zapsters_csrf=xyz; Path=/api/v1/auth; SameSite=Lax",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("{}", { status: 200, headers: upstreamHeaders })),
    );

    const { POST } = await import("@/app/api/backend/[...path]/route");
    const req = new Request("https://app.example.test/api/backend/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "a@b.com", password: "pw" }),
    });

    const res = await POST(req, { params: Promise.resolve({ path: ["auth", "login"] }) });
    const cookies = res.headers.getSetCookie();

    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toContain("Path=/api/backend/auth/refresh");
    expect(cookies[1]).toContain("Path=/api/backend/auth");
  });
});
