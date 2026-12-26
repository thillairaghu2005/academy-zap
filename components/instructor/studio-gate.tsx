"use client";

import Link from "next/link";
import { ShieldX } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";

/** Controls what the UI shows; the API enforces the role itself. */
export function StudioGate({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isInstructor } = useSession();

  if (isLoading) {
    return (
      <PageContainer narrow>
        <SkeletonLines count={6} />
      </PageContainer>
    );
  }
  if (!user || !isInstructor) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={ShieldX}
          title="Instructor access required"
          description="Sign in with an author or admin account."
          primaryAction={
            <Button asChild>
              <Link href="/login?next=/instructor">Sign in</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }
  return children;
}
