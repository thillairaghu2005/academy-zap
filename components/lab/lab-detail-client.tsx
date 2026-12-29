"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  LoaderCircle,
  Lock,
  Play,
  ShieldQuestion,
  Terminal,
} from "lucide-react";

import type { Lab } from "@/lib/contracts/lab";
import type { LabDetail } from "@/lib/contracts/lab-notebook";
import {
  getLab,
  provisionPreviewSession,
  provisionSession,
} from "@/lib/data/lab-facade";
import { DEMO_MODE } from "@/lib/config";
import { REAL_BACKEND } from "@/lib/features";
import { getCatalogProduct, hasEntitlement } from "@/lib/fixtures/services/commerce";
import { AddToCartButton } from "@/components/commerce/add-to-cart-button";
import { BuyNowButton } from "@/components/commerce/buy-now-button";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { LabTerminalShell } from "@/components/lab/terminal-shell";

/* ------------------------------------------------------------------ */
/*  Lab detail — objectives, meta, and the Start-Lab flow.             */
/*                                                                     */
/*  Start Lab → provisionSession() (mock orchestrator) → navigate to   */
/*  the session view. States: loading, 404, error, provision spinner.  */
/* ------------------------------------------------------------------ */

const DIFFICULTY_LABEL: Record<Lab["difficulty"], string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function LabDetailClient({
  labId,
  initialLab,
}: {
  labId: string;
  initialLab?: Lab;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useSession();

  const labQuery = useQuery({
    queryKey: ["lab", labId],
    queryFn: () => getLab(labId),
    initialData: initialLab,
  });

  const previewSessionQuery = useQuery({
    queryKey: ["lab-preview-session", labId],
    queryFn: () => provisionPreviewSession(labId),
    enabled: Boolean(labQuery.data && !user),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

  // F6 entitlement gate: some labs are sold as lab passes (catalog lookup).
  const catalogQuery = useQuery({
    queryKey: ["catalog-product", labId],
    queryFn: () => getCatalogProduct(labId),
    enabled: Boolean(user) && !REAL_BACKEND,
  });
  const entitlementQuery = useQuery({
    queryKey: ["entitlement", labId, user?.id ?? ""],
    queryFn: () => hasEntitlement(user?.id ?? "", labId),
    enabled: Boolean(user && catalogQuery.data),
  });
  const isPaidLab = Boolean(catalogQuery.data);
  const isLocked = Boolean(
    isPaidLab && user && entitlementQuery.data === false,
  );
  // While the entitlement read is in flight, a paid lab must not show the
  // Start button (it could be clicked before access resolves).
  const accessPending = Boolean(isPaidLab && user && entitlementQuery.isLoading);

  const provision = useMutation({
    mutationFn: () =>
      provisionSession(labId, user?.id ?? "").then((session) => {
        router.push(`/labs/${labId}/session/${session.session_id}`);
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["lab", labId] });
      void queryClient.invalidateQueries({ queryKey: ["entitlement", labId] });
    },
  });

  /* ---------- Loading ---------- */
  if (labQuery.isLoading) {
    return (
      <PageContainer>
        <SkeletonLines count={2} className="max-w-xl" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <SkeletonLines count={6} />
          <Card className="h-64 p-4">
            <SkeletonLines count={3} />
          </Card>
        </div>
      </PageContainer>
    );
  }

  /* ---------- Error / 404 ---------- */
  if (labQuery.isError || !labQuery.data) {
    const err = labQuery.error;
    const is404 =
      err instanceof Error &&
      "status" in err &&
      (err as { status: number }).status === 404;
    return (
      <PageContainer>
        {is404 ? (
          <EmptyState
            icon={ShieldQuestion}
            title="Lab not found"
            description={`No lab exists with the id "${labId}". It may have been unpublished or the URL is wrong.`}
            action={
              <Button variant="outline" asChild>
                <Link href="/labs">Browse labs</Link>
              </Button>
            }
          />
        ) : (
          <ErrorState
            title="Lab unavailable"
            message={
              err instanceof Error
                ? err.message
                : "The lab catalog demo data is unavailable."
            }
            code="LAB_ERR"
            onRetry={() => labQuery.refetch()}
          />
        )}
      </PageContainer>
    );
  }

  const lab = labQuery.data;
  const hasNotebook = Boolean(
    (labQuery.data as LabDetail).notebook,
  );

  return (
    <PageContainer>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left — description + objectives */}
        <div className="flex flex-col gap-6">
          <div>
            <h1 className="font-display text-h1">{lab.title}</h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{lab.description}</p>
            <p className="mt-3 text-sm text-muted-foreground">
              {DIFFICULTY_LABEL[lab.difficulty]} · {lab.category} · about {lab.estimated_minutes} min ·{" "}
              {lab.requires_gui ? "Browser desktop" : "Browser terminal"}
            </p>
          </div>

          {/* Terminal sandboxes are simulated, so the real backend offers notebooks only. */}
          {!user && !hasNotebook && !REAL_BACKEND ? (
            <div>
              <div className="mb-3">
                <h2 className="font-display text-h2">Try the shell</h2>
                <p className="mt-1 text-sm text-muted-foreground">Guest preview. Nothing is saved.</p>
              </div>
              <Card className="h-[320px] overflow-hidden border-foreground/20 bg-zinc-950 p-0">
                {previewSessionQuery.isLoading ? (
                  <SkeletonLines count={3} className="p-5" />
                ) : previewSessionQuery.data ? (
                  <LabTerminalShell sessionId={previewSessionQuery.data.session_id} />
                ) : (
                  <p className="p-5 text-sm text-zinc-300">
                    The guest terminal is unavailable right now. Sign in to start a full session.
                  </p>
                )}
              </Card>
            </div>
          ) : !user && hasNotebook ? (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-display text-h3">Browser notebook</h2>
              <p className="mt-1 text-sm text-muted-foreground">Sign in to run code, save it and track progress.</p>
            </div>
          ) : null}

          <div>
            <h2 className="font-display text-h2">Objectives</h2>
            <Card className="mt-3">
              <ol className="divide-y divide-border">
                {lab.objectives.map((objective, i) => (
                  <li key={objective.id} className="flex items-start gap-3 px-5 py-4">
                    <span className="text-sm tabular-nums text-muted-foreground">{i + 1}.</span>
                    <div className="min-w-0">
                      <p className="font-medium">{objective.title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{objective.description}</p>
                      {objective.hints.length > 0 ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {objective.hints.length} {objective.hints.length === 1 ? "hint" : "hints"} available
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>

        {/* Right — start card */}
        <div className="lg:sticky lg:top-20">
          <Card className="flex flex-col gap-4 p-5">
            <h2 className="font-display text-h3">Start the lab</h2>
            <p className="text-sm text-muted-foreground">
              The sandbox shuts down after {lab.hard_timeout_minutes} minutes.
            </p>

            {!user && isPaidLab ? (
              <Button className="w-full gap-2" asChild>
                <Link href={`/login?next=/labs/${labId}`}>
                  <Lock className="size-4" />
                  Sign in to buy this lab
                </Link>
              </Button>
            ) : accessPending ? (
              <Button disabled className="w-full gap-2">
                <LoaderCircle className="size-4 animate-spin" />
                Checking access…
              </Button>
            ) : isLocked ? (
              <div className="flex flex-col gap-2">
                <BuyNowButton productId={labId} className="w-full" />
                <AddToCartButton productId={labId} className="w-full" />
              </div>
            ) : !user ? (
              <Button className="w-full gap-2" asChild>
                <Link href={`/login?next=/labs/${labId}`}>
                  <Lock className="size-4" />
                  Sign in to save progress
                </Link>
              </Button>
            ) : hasNotebook ? (
              <Button className="w-full gap-2" asChild>
                <Link href={`/labs/${labId}/notebook`}>
                  <Terminal className="size-4" />
                  Open notebook
                </Link>
              </Button>
            ) : REAL_BACKEND ? (
              <Button disabled className="w-full">Terminal labs are not available yet</Button>
            ) : (
              <Button
                onClick={() => provision.mutate()}
                disabled={provision.isPending}
                className="w-full gap-2"
              >
                {provision.isPending ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Provisioning…
                  </>
                ) : (
                  <>
                    <Play className="size-4" />
                    Start Lab
                  </>
                )}
              </Button>
            )}

            {isLocked ? (
              <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                This lab needs a lab pass.
              </p>
            ) : null}

            {provision.isError ? (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-border-strong bg-muted p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  {provision.error instanceof Error
                    ? provision.error.message
                    : "Provisioning failed."}
                </span>
              </div>
            ) : null}
          </Card>

          {DEMO_MODE ? (
            <p className="mt-3 text-xs text-muted-foreground">Demo: the sandbox is simulated.</p>
          ) : null}
        </div>
      </div>
    </PageContainer>
  );
}
