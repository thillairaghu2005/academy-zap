"use client";

import * as React from "react";
import { formatLongEnglishDate } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, BadgeX, ShieldQuestion } from "lucide-react";

import { verifyBadge } from "@/lib/fixtures/services/gamification";
import { Logo } from "@/components/layout/logo";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STATUS_META = {
  verified: {
    label: "Verified credential",
    icon: BadgeCheck,
    text: "text-success-strong",
    description: "This credential is valid.",
  },
  flagged: {
    label: "Under review",
    icon: ShieldQuestion,
    text: "text-warning-strong",
    description: "Don't rely on this credential until the review ends.",
  },
  revoked: {
    label: "Credential revoked",
    icon: BadgeX,
    text: "text-foreground",
    description: "This credential is no longer valid.",
  },
} as const;

export function VerifyClient({ credentialId }: { credentialId: string }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["verify", credentialId],
    queryFn: () => verifyBadge(credentialId),
    retry: false,
  });

  if (isLoading) {
    return (
      <PageContainer narrow>
        <Card className="space-y-4 p-5 sm:p-8" aria-busy="true" aria-label="Checking credential">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton className="h-32 w-full" />
        </Card>
      </PageContainer>
    );
  }
  if (isError || !data) {
    return (
      <PageContainer narrow>
        <ErrorState
          title="Credential not found"
          message="We couldn't verify this credential ID. Check the link and try again."
          code="credential_not_found"
          onRetry={() => refetch()}
        />
      </PageContainer>
    );
  }

  const meta = STATUS_META[data.status];
  const StatusIcon = meta.icon;
  const details = [
    ["Awarded to", data.subject.display_name],
    ["Skill area", data.claim.category],
    ["Rank at issue", `${data.claim.rank_name}, level ${data.claim.level}`],
    ["Date earned", formatLongEnglishDate(data.claim.earned_at)],
    ["Credential ID", credentialId],
  ];

  return (
    <PageContainer narrow>
      <Card className="p-5 sm:p-8">
        <Logo size={30} linkTo={null} />
        <p className={cn("mt-6 flex items-center gap-2 font-semibold", meta.text)}>
          <StatusIcon className="size-5" aria-hidden="true" />
          {meta.label}
        </p>
        <h1 className="mt-2 break-words font-display text-h1 text-foreground">{data.badge_name}</h1>
        <p className="mt-2 text-muted-foreground">
          {meta.description} {data.note}
        </p>

        <dl className="mt-6 divide-y divide-border border-y border-border">
          {details.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-muted-foreground">
            Signature
          </summary>
          <code className="block break-all rounded-lg border border-border bg-secondary p-3 text-xs leading-relaxed text-muted-foreground">
            {data.signature}
          </code>
        </details>
      </Card>
    </PageContainer>
  );
}
