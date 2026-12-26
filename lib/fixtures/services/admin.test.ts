import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("B3 credential review data boundary", () => {
  it("serves the isolated demo review queue in demo mode", async () => {
    const { listCredentialReviews } = await import("@/lib/fixtures/services/admin");
    const reviews = await listCredentialReviews("flagged");
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews[0]?.status).toBe("flagged");
  });

  it("rejects invalid demo transitions like the real API", async () => {
    const { transitionCredentialReview } = await import("@/lib/fixtures/services/admin");
    // rev-8d11 is already revoked — revoked is terminal in the demo too.
    await expect(
      transitionCredentialReview("rev-8d11-0000-0000-000000000002", "verified", null),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("appends a decision to the immutable demo history", async () => {
    const { getCredentialReview, transitionCredentialReview } = await import(
      "@/lib/fixtures/services/admin"
    );
    const result = await transitionCredentialReview(
      "rev-2c9e-0000-0000-000000000001",
      "verified",
      "Cleared after review",
    );
    expect(result.status).toBe("verified");
    const detail = await getCredentialReview("rev-2c9e-0000-0000-000000000001");
    expect(detail.history.at(-1)?.new_status).toBe("verified");
  });

  it("reads the authoritative backend review queue in backend mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "backend");
    vi.stubEnv("ZAPSTERS_API_URL", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: "11111111-1111-4111-8111-000000000001",
              public_id: "b-flagged-2c9e",
              user_id: "22222222-2222-4222-8222-000000000001",
              badge_id: "bdg-bash-02",
              credential_type: "badge",
              status: "flagged",
              issuer: "Zapsters",
              source_event_id: "33333333-3333-4333-8333-000000000001",
              issued_at: "2026-07-01T10:00:00Z",
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    const { listCredentialReviews } = await import("@/lib/fixtures/services/admin");
    const reviews = await listCredentialReviews("flagged");

    expect(reviews).toHaveLength(1);
    expect(reviews[0]?.status).toBe("flagged");
  });

  it("posts a transition to the backend and returns current status + appended history", async () => {
    vi.stubEnv("NEXT_PUBLIC_AUTH_MODE", "backend");
    vi.stubEnv("ZAPSTERS_API_URL", "https://api.example.test");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "11111111-1111-4111-8111-000000000001",
          status: "verified",
          history: [
            {
              id: "44444444-4444-4444-8444-000000000001",
              previous_status: "flagged",
              new_status: "verified",
              reviewer_id: "55555555-5555-4555-8555-000000000001",
              reason: "Cleared after review",
              created_at: "2026-07-03T10:00:00Z",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { transitionCredentialReview } = await import("@/lib/fixtures/services/admin");
    const result = await transitionCredentialReview(
      "11111111-1111-4111-8111-000000000001",
      "verified",
      "Cleared after review",
    );

    expect(result.status).toBe("verified");
    expect(result.history).toHaveLength(1);
  });
});
