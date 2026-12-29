"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getAccount, requestVerification, verifyEmail } from "@/lib/fixtures/services/account";
import { authLinkClass } from "@/components/auth/auth-backdrop";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { AuthCard } from "./auth-card";
import { errorText } from "./error-text";
import { useHashToken } from "./use-hash-token";

export function VerifyCard() {
  const token = useHashToken();
  const { user, isLoading } = useSession();
  const client = useQueryClient();
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => getAccount(user!),
    enabled: Boolean(user),
  });
  const confirm = useMutation({
    mutationFn: () => verifyEmail(token!, user!),
    onSuccess: () => client.invalidateQueries({ queryKey: ["account"] }),
  });
  const resend = useMutation({ mutationFn: () => requestVerification(user!) });
  const error = account.error ?? confirm.error ?? resend.error;

  const body = () => {
    if (token === undefined || isLoading || (user && account.isPending)) {
      return <p role="status">Loading…</p>;
    }
    if (!user) {
      return (
        <>
          <p>Sign in to the account first, then open the link again.</p>
          <Link href="/login" className={authLinkClass}>
            Sign in
          </Link>
        </>
      );
    }
    if (confirm.isSuccess || account.data?.email_verified) {
      return (
        <>
          <p role="status">Your email is verified.</p>
          <Button asChild>
            <Link href="/dashboard">Continue</Link>
          </Button>
        </>
      );
    }
    return (
      <>
        <p>
          {token ? "Confirm that " : "We have not verified "}
          <span className="font-medium break-all">{user.email}</span>
          {token ? " is yours." : " yet."}
        </p>
        {token ? (
          <Button onClick={() => confirm.mutate()} disabled={confirm.isPending}>
            Verify email
          </Button>
        ) : null}
        {resend.isSuccess ? (
          <p role="status">A new link is on its way.</p>
        ) : (
          <Button variant="outline" onClick={() => resend.mutate()} disabled={resend.isPending}>
            Send a new link
          </Button>
        )}
      </>
    );
  };

  return (
    <AuthCard title="Verify your email">
      <div className="flex flex-col items-center gap-3 text-center text-sm">
        {body()}
        {error ? (
          <p role="alert" className="text-destructive">
            {errorText(error)}
          </p>
        ) : null}
      </div>
    </AuthCard>
  );
}
