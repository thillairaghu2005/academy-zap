"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FlaskConical,
  Hourglass,
  LoaderCircle,
  Lock,
  RefreshCcw,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
} from "lucide-react";

import type {
  CheckoutSession,
  Entitlement,
  Order,
} from "@/lib/contracts/commerce";
import {
  getCheckout,
  getEntitlements,
  getOrderForCheckout,
  replayWebhook,
  simulatePaymentCompletion,
} from "@/lib/fixtures/services/commerce";
import { downloadReceipt } from "@/lib/fixtures/store/receipts";
import { formatMoney } from "@/lib/format";
import { DEMO_MODE } from "@/lib/config";
import { cartQueryKey } from "@/components/commerce/cart-query";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonCard, SkeletonLines } from "@/components/shared/skeletons";

/* ------------------------------------------------------------------ */
/*  Checkout session — rendered around the HOSTED checkout embed.      */
/*                                                                    */
/*  Hard rule (build.md §2.7 / platform doc §2.3): never render a      */
/*  custom card-number input. The mock "embed" below is the provider-  */
/*  hosted page stand-in (Razorpay sandbox): it carries the order      */
/*  summary and a pay action, but the payment form itself lives with   */
/*  the provider. Swapping in the real sandbox iframe later is a       */
/*  one-field change (checkout_url).                                   */
/*                                                                    */
/*  States: pending (embed) · paid (entitlements granted) · failed     */
/*  (provider decline) · expired · not_found · provider-down (503).    */
/* ------------------------------------------------------------------ */

const PROVIDER_LABEL = "Razorpay";

function Countdown({ expiresAt }: { expiresAt: string }) {
  const [leftMs, setLeftMs] = React.useState(() => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.max(0, diff);
  });

  React.useEffect(() => {
    const t = setInterval(() => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      setLeftMs(Math.max(0, diff));
    }, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  if (leftMs <= 0) return <span>expired</span>;
  const total = Math.floor(leftMs / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return (
    <span className="inline-flex items-center gap-1.5 font-mono">
      <Clock className="size-3 text-muted-foreground" />
      {m}:{s.toString().padStart(2, "0")}
    </span>
  );
}

/* ---------------- Hosted embed mock (pending state) ---------------- */

function HostedEmbed({
  session,
  onPaid,
}: {
  session: CheckoutSession;
  onPaid: (order: Order | null) => void;
}) {
  const queryClient = useQueryClient();
  const payMutation = useMutation({
    mutationFn: () => simulatePaymentCompletion(session.checkout_id),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["checkout", session.checkout_id] });
      if (result.duplicated) {
        toast.info("Webhook replay detected — no new charge.");
      }
      onPaid(result.order);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      {/* Provider frame chrome */}
      <div className="flex items-center gap-3 bg-muted/30 px-4 py-3">
        <CreditCard className="size-5 text-foreground shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold ">{PROVIDER_LABEL} Checkout</p>
          <p className="text-caption text-muted-foreground">
            hosted checkout · sandbox test mode
          </p>
        </div>
        <Badge variant="outline" className="gap-1 text-caption text-muted-foreground">
          <Lock className="size-3" />
          hosted
        </Badge>
      </div>

      {/* Embed body — the provider page content (mock) */}
      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/20 p-3">
          {session.cart.items.map((item) => (
            <div
              key={item.product_id}
              className="flex items-center justify-between gap-3 p-2.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                {item.kind === "lab" ? (
                  <FlaskConical className="size-4 shrink-0 text-foreground" />
                ) : (
                  <BookOpen className="size-4 shrink-0 text-foreground" />
                )}
                <span className="truncate font-medium text-foreground">{item.title}</span>
                {item.quantity > 1 ? (
                  <Badge variant="outline" className="text-caption">
                    ×{item.quantity}
                  </Badge>
                ) : null}
              </span>
              <span className="font-semibold text-foreground">
                {formatMoney(
                  item.unit_price_cents * item.quantity,
                  session.currency,
                )}
              </span>
            </div>
          ))}
          <div className="mt-2 flex items-center justify-between px-2 pt-4 pb-1">
            <span className="text-sm font-semibold">Total</span>
            <span className="font-display text-2xl font-bold">
              {formatMoney(session.amount_cents, session.currency)}
            </span>
          </div>
        </div>

        {/* The provider's pay action — not a card form */}
        <Button
          className="w-full"
          size="lg"
          disabled={payMutation.isPending}
          onClick={() => payMutation.mutate()}
        >
          {payMutation.isPending ? (
            <>
              <LoaderCircle className="animate-spin" />
              Processing with {PROVIDER_LABEL}…
            </>
          ) : (
            <>
              Pay {formatMoney(session.amount_cents, session.currency)}
              <ArrowRight />
            </>
          )}
        </Button>

        <div className="flex items-center justify-center gap-2 pt-1 text-caption text-muted-foreground">
          <ShieldCheck className="size-3.5 text-foreground" />
          <span>
            {PROVIDER_LABEL} hosts the form. We never see your card.
          </span>
        </div>

        {payMutation.isError ? (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-xs text-destructive">
            <TriangleAlert className="size-4 shrink-0" />
            <span className="font-medium">
              {payMutation.error instanceof Error
                ? payMutation.error.message
                : "Payment processing failed."}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------- Paid / failed / expired panels ---------------- */

function PaidPanel({
  session,
  order,
  granted,
  onReplay,
  replayResult,
  replaying,
}: {
  session: CheckoutSession;
  order: Order | null;
  granted: Entitlement[];
  onReplay: () => void;
  replayResult: { duplicated: boolean } | null;
  replaying?: boolean;
}) {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-12 text-center"
    >
      <CheckCircle2 className="mb-5 size-12 text-foreground" />
      <h2 className="font-display text-h2 text-foreground">
        Payment succeeded
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        Your order is confirmed and access is unlocked.
      </p>

      <div className="mt-5 w-full max-w-md rounded-lg border border-border bg-card p-4 text-left text-xs">
        <div className="flex flex-col gap-1.5 font-mono text-muted-foreground">
          <p className="flex justify-between gap-4">
            <span>checkout_id</span>
            <span className="text-foreground">{session.checkout_id}</span>
          </p>
          <p className="flex justify-between gap-4">
            <span>order_id</span>
            <span className="text-foreground">{order?.order_id ?? "—"}</span>
          </p>
          <p className="flex justify-between gap-4">
            <span>provider</span>
            <span className="text-foreground">{session.provider}</span>
          </p>
          <p className="flex justify-between gap-4">
            <span>idempotency_key</span>
            <span className="min-w-0 truncate text-foreground">
              {session.idempotency_key}
            </span>
          </p>
        </div>
      </div>

      {granted.length > 0 ? (
        <div className="mt-5 w-full max-w-md rounded-lg border border-border bg-card p-4 text-left">
          <p className="text-caption font-semibold text-muted-foreground">
            Granted to your account
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            {granted.map((g) => (
              <li key={g.product_id} className="flex items-center gap-2">
                <BadgeCheck className="size-4 shrink-0 text-foreground" />
                <span className="truncate">
                  {session.cart.items.find((i) => i.product_id === g.product_id)
                    ?.title ?? g.product_id}
                </span>
                <span className="ml-auto shrink-0 text-caption text-muted-foreground">
                  {g.kind}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => order && downloadReceipt(order)}
          disabled={!order}
        >
          <Download className="size-3.5" />
          Download receipt
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onReplay}
          disabled={replaying || replayResult !== null}
        >
          {replaying ? (
            <LoaderCircle className="size-3.5 animate-spin" />
          ) : (
            <RefreshCcw className="size-3.5" />
          )}
          Replay webhook (idempotency demo)
        </Button>
        <Button variant="gradient" size="sm" asChild>
          <Link href="/cart">
            <ShoppingCart className="size-3.5" />
            Back to cart
          </Link>
        </Button>
      </div>

      {replayResult ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-md border border-border bg-secondary px-3 py-1.5 text-xs text-foreground">
          <BadgeCheck className="size-3.5 text-foreground" />
          Replayed — same idempotency_key, no double charge, no duplicate
          fulfillment.
        </p>
      ) : null}
    </div>
  );
}

function DeclinedPanel() {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-12 text-center"
    >
      <TriangleAlert className="mb-5 size-12 text-foreground" />
      <h2 className="font-display text-h2 text-foreground">
        Payment declined
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        No charge was made. Start a new checkout to try again.
      </p>
      <Button variant="gradient" className="mt-5" asChild>
        <Link href="/cart">
          Back to cart
          <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}

function ExpiredPanel() {
  return (
    <div
      className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-12 text-center"
    >
      <Hourglass className="mb-5 size-12 text-foreground" />
      <h2 className="font-display text-h2 text-foreground">
        Checkout expired
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        This link lasts 30 minutes. Your cart is unchanged.
      </p>
      <Button variant="gradient" className="mt-5" asChild>
        <Link href="/cart">
          Start a new checkout
          <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}

/* ---------------- Main client ---------------- */

export function CheckoutClient({ checkoutId }: { checkoutId: string }) {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id ?? "";

  const sessionQuery = useQuery({
    queryKey: ["checkout", checkoutId],
    queryFn: () => getCheckout(checkoutId),
    enabled: Boolean(user),
  });

  const isPaid = sessionQuery.data?.status === "paid";
  const entitlementsQuery = useQuery({
    queryKey: ["entitlements", userId],
    queryFn: () => getEntitlements(userId),
    enabled: Boolean(isPaid && userId),
  });
  // Orders-table read: deep-linked paid sessions (cs-paid-demo) resolve
  // their order from the store; live payments pass it through the mutation.
  const orderQuery = useQuery({
    queryKey: ["order-for-checkout", checkoutId],
    queryFn: () => getOrderForCheckout(checkoutId),
    enabled: Boolean(user && isPaid),
  });

  const [paidOrder, setPaidOrder] = React.useState<Order | null>(null);
  const [replayResult, setReplayResult] = React.useState<{
    duplicated: boolean;
  } | null>(null);

  const replayMutation = useMutation({
    mutationFn: () => replayWebhook(checkoutId),
    onSuccess: (result) => {
      setReplayResult(result);
      void queryClient.invalidateQueries({ queryKey: ["checkout", checkoutId] });
      void queryClient.invalidateQueries({ queryKey: ["order-for-checkout", checkoutId] });
      void queryClient.invalidateQueries({ queryKey: ["entitlements", userId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const refreshSession = (order: Order | null) => {
    setPaidOrder(order);
    queryClient.invalidateQueries({ queryKey: ["checkout", checkoutId] });
    void queryClient.invalidateQueries({ queryKey: cartQueryKey(userId) });
  };

  if (!user) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={ShoppingCart}
          title="Sign in to complete checkout"
          description="Checkout sessions are tied to your account."
          action={
            <Button asChild>
              <Link href={`/login?next=${encodeURIComponent(`/checkout/${checkoutId}`)}`}>Sign in</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  /* ---------- Loading ---------- */
  if (sessionQuery.isLoading) {
    return (
      <PageContainer narrow>
        <SkeletonLines count={1} className="max-w-sm" />
        <div className="mt-6">
          <SkeletonCard className="h-80" />
        </div>
      </PageContainer>
    );
  }

  /* ---------- Error (404 / 503) ---------- */
  if (sessionQuery.isError || !sessionQuery.data) {
    const err = sessionQuery.error;
    const status =
      err instanceof Error && "status" in err
        ? (err as { status: number }).status
        : null;
    return (
      <PageContainer narrow>
        {status === 404 ? (
          <EmptyState
            icon={ShoppingCart}
            title="Checkout session not found"
            description={`No session exists with the id "${checkoutId}". Sessions are single-use — create a new checkout from your cart.`}
            action={
              <Button variant="gradient" asChild>
                <Link href="/cart">
                  Back to cart
                  <ArrowRight />
                </Link>
              </Button>
            }
          />
        ) : (
          <ErrorState
            title="Payment provider unreachable"
            message={
              err instanceof Error
                ? err.message
                : "The payment provider could not be reached (simulated)."
            }
            code="CHECKOUT_DOWN"
            onRetry={() => sessionQuery.refetch()}
          />
        )}
      </PageContainer>
    );
  }

  const session = sessionQuery.data;

  /* ---------- Expired ---------- */
  if (session.status === "expired") {
    return (
      <PageContainer narrow>
        <ExpiredPanel />
      </PageContainer>
    );
  }

  /* ---------- Paid ---------- */
  if (session.status === "paid") {
    const purchased = new Set(
      session.cart.items.map((i) => i.product_id),
    );
    const granted = (entitlementsQuery.data?.entitlements ?? []).filter((e) =>
      purchased.has(e.product_id),
    );
    const order = orderQuery.data ?? paidOrder;
    return (
      <PageContainer narrow>
        <PaidPanel
          session={session}
          order={order}
          granted={granted}
          onReplay={() => replayMutation.mutate()}
          replayResult={replayResult}
          replaying={replayMutation.isPending}
        />
      </PageContainer>
    );
  }

  /* ---------- Failed ---------- */
  if (session.status === "failed") {
    return (
      <PageContainer narrow>
        <DeclinedPanel />
      </PageContainer>
    );
  }

  /* ---------- Pending: the hosted embed ---------- */
  return (
    <PageContainer narrow>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-h1">
            Complete your purchase
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5" />
            Session expires in <Countdown expiresAt={session.expires_at} />
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/cart">Back to cart</Link>
        </Button>
      </div>

      <HostedEmbed session={session} onPaid={refreshSession} />

      {/* Delivery expectation timeline (UI §7.1) */}
      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { title: "Pay securely", body: "On the provider's page." },
          { title: "Instant access", body: "Your item unlocks right away." },
          { title: "Get a receipt", body: "Find it in your profile." },
        ].map((step, index) => (
          <li key={step.title} className="flex flex-col items-center rounded-xl border border-border bg-card p-4 text-center sm:items-start sm:text-left">
            <span className="mb-2 font-display text-sm font-bold text-foreground">
              {index + 1}.
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">{step.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Demo strip + mock note — demo scaffolding, gated in production. */}
      {DEMO_MODE ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-3">
            <p className="text-caption font-semibold text-muted-foreground">
              Demo states
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/checkout/cs-fail-demo">Declined payment</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/checkout/cs-expired-demo">Expired session</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/checkout/cs-paid-demo">Already paid</Link>
            </Button>
          </div>
      ) : null}
    </PageContainer>
  );
}
