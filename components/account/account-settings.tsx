"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Account } from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import {
  changePassword,
  listSessions,
  revokeOtherSessions,
  revokeSession,
} from "@/lib/fixtures/services/account";
import { Field } from "@/components/instructor/fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { errorText } from "./error-text";
import { SettingsShell } from "./settings-shell";

const linkClass = "inline-flex min-h-11 items-center font-medium underline underline-offset-4";

function PasswordCard({ account, user }: { account: Account; user: SessionUser }) {
  const client = useQueryClient();
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const save = useMutation({
    mutationFn: () => changePassword(current, next, user),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      return client.invalidateQueries({ queryKey: ["account-sessions"] });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Password</CardTitle>
      </CardHeader>
      <CardContent>
        {account.has_password ? (
          <form
            className="flex max-w-sm flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <Field label="Current password">
              <PasswordInput
                required
                maxLength={256}
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </Field>
            <Field label="New password (8+ characters)">
              <PasswordInput
                required
                minLength={8}
                maxLength={256}
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </Field>
            {save.error ? (
              <p role="alert" className="text-small text-destructive">
                {errorText(save.error)}
              </p>
            ) : null}
            {save.isSuccess ? (
              <p role="status" className="text-small">
                Password changed. Other devices are signed out.
              </p>
            ) : null}
            <Button type="submit" className="w-fit" disabled={save.isPending}>
              Change password
            </Button>
          </form>
        ) : (
          <p className="text-small">
            You sign in with Google or GitHub.{" "}
            <Link href="/reset" className={linkClass}>
              Set a password by email
            </Link>
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function SessionsCard() {
  const client = useQueryClient();
  const sessions = useQuery({ queryKey: ["account-sessions"], queryFn: listSessions });
  const onSuccess = () => client.invalidateQueries({ queryKey: ["account-sessions"] });
  const revoke = useMutation({ mutationFn: revokeSession, onSuccess });
  const others = useMutation({ mutationFn: revokeOtherSessions, onSuccess });
  const error = sessions.error ?? revoke.error ?? others.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Active sessions</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {sessions.isPending ? <p role="status">Loading…</p> : null}
        <ul className="flex flex-col divide-y">
          {sessions.data?.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-small font-medium break-words">
                  {session.user_agent || "Unknown device"}
                </p>
                <p className="text-caption text-muted-foreground">
                  {session.current ? "This device. " : ""}
                  Last used {new Date(session.last_seen_at).toLocaleString()}
                </p>
              </div>
              {session.current ? null : (
                <Button
                  variant="outline"
                  onClick={() => revoke.mutate(session.id)}
                  disabled={revoke.isPending}
                >
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
        {error ? (
          <p role="alert" className="text-small text-destructive">
            {errorText(error)}
          </p>
        ) : null}
        {others.isSuccess ? (
          <p role="status" className="text-small">
            Other devices are signed out.
          </p>
        ) : null}
        <Button
          variant="outline"
          className="w-fit"
          onClick={() => others.mutate()}
          disabled={others.isPending}
        >
          Sign out all other devices
        </Button>
      </CardContent>
    </Card>
  );
}

export function AccountSettings() {
  return (
    <SettingsShell>
      {(account, user) => (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Email</CardTitle>
            </CardHeader>
            <CardContent className="text-small">
              <p className="break-all">{account.email}</p>
              {account.email_verified ? (
                <p className="text-muted-foreground">Verified</p>
              ) : (
                <Link href="/verify" className={linkClass}>
                  Verify this address
                </Link>
              )}
            </CardContent>
          </Card>
          <PasswordCard account={account} user={user} />
          <SessionsCard />
        </>
      )}
    </SettingsShell>
  );
}
