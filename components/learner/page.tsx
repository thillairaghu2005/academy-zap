"use client";

import * as React from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonCard } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/contracts/session";

/** Title, and the children only once someone is signed in. */
export function LearnerPage({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: (user: SessionUser) => React.ReactNode;
}) {
  const { user } = useSession();
  return (
    <PageContainer>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-h1">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      <div className="mt-6">
        {user ? (
          children(user)
        ) : (
          <EmptyState
            icon={LogIn}
            title="Sign in to continue"
            description="This page shows your own learning."
            primaryAction={
              <Button asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            }
          />
        )}
      </div>
    </PageContainer>
  );
}

/** Loading and error states of the queries a page needs. */
export function Loaded({
  queries,
  children,
}: {
  queries: { isLoading: boolean; isError: boolean; refetch: () => unknown }[];
  children: React.ReactNode;
}) {
  if (queries.some((q) => q.isError)) {
    return (
      <ErrorState
        title="Could not load this page"
        message="Check your connection and try again."
        onRetry={() => queries.forEach((q) => void q.refetch())}
      />
    );
  }
  if (queries.some((q) => q.isLoading)) return <SkeletonCard className="h-40" />;
  return children;
}
