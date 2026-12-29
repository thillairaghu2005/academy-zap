"use client";

import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { ApiError, apiErrorMessage } from "@/lib/api/client";
import { getPublicProfile } from "@/lib/fixtures/services/practice";
import { formatLongEnglishDate } from "@/lib/format";

const ROW = "flex min-h-11 flex-wrap items-center justify-between gap-2 py-2";

export function PublicProfileView({ handle }: { handle: string }) {
  const query = useQuery({
    queryKey: ["public-profile", handle],
    queryFn: () => getPublicProfile(handle),
    retry: false,
  });
  const profile = query.data;

  if (query.isError) {
    const missing = !(query.error instanceof ApiError) || query.error.status === 404;
    return (
      <PageContainer narrow>
        {missing ? (
          <EmptyState icon={UserRound} title="Profile not found" description="It is private, or the address is wrong." />
        ) : (
          <ErrorState message={apiErrorMessage(query.error)} onRetry={() => query.refetch()} />
        )}
      </PageContainer>
    );
  }
  if (!profile) return <PageContainer narrow><SkeletonLines count={5} /></PageContainer>;

  return (
    <PageContainer narrow>
      <h1 className="font-display text-h1">{profile.name}</h1>
      <p className="mt-1 text-sm text-muted-foreground">@{profile.handle}</p>

      <h2 className="mt-10 font-display text-h3">Credentials</h2>
      {profile.credentials.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">None yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {profile.credentials.map((credential, index) => (
            <li key={index} className={ROW}>
              <span className="font-medium">{credential.title}</span>
              <span className="text-sm text-muted-foreground">{formatLongEnglishDate(credential.issued_at)}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 font-display text-h3">Solved problems</h2>
      {profile.problems.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">None yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {profile.problems.map((problem) => (
            <li key={problem.id} className={ROW}>
              <span className="font-medium">{problem.title}</span>
              <span className="text-sm capitalize text-muted-foreground">{problem.difficulty}</span>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
