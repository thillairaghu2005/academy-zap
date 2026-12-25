"use client";

import { useQuery } from "@tanstack/react-query";
import { GitBranch, Globe2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { listOAuthProviders } from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";

const PROVIDERS = [
  { id: "google", label: "Google", icon: Globe2 },
  { id: "github", label: "GitHub", icon: GitBranch },
];

/** A button works only when the backend has that provider's secrets. */
export function SocialSignIn({ next }: { next?: string }) {
  const { data: configured = [] } = useQuery({
    queryKey: ["oauth-providers"],
    queryFn: listOAuthProviders,
    enabled: AUTH_MODE === "backend",
  });

  return (
    <>
      <div className="grid gap-2">
        {PROVIDERS.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            className="bg-card hover:bg-surface-3 disabled:border-border disabled:text-muted-foreground disabled:opacity-100"
            disabled={!configured.includes(id)}
            // A full page load: the backend answers with a redirect to the provider.
            onClick={() =>
              window.location.assign(
                `/api/backend/auth/oauth/${id}/start${next ? `?next=${encodeURIComponent(next)}` : ""}`,
              )
            }
          >
            <Icon /> Continue with {label}
          </Button>
        ))}
      </div>
      <div className="relative py-1 text-center text-xs text-muted-foreground before:absolute before:left-0 before:right-0 before:top-1/2 before:border-t before:border-border">
        <span className="relative bg-card px-3">or use your email</span>
      </div>
    </>
  );
}
