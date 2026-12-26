"use client";

import * as React from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";

import { setPassword } from "@/lib/fixtures/services/customers";
import { authLinkClass } from "@/components/auth/auth-backdrop";
import { Field } from "@/components/instructor/fields";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";

export function SetPasswordForm() {
  /** undefined while reading the address, null when it carries no token. */
  const [token, setToken] = React.useState<string | null | undefined>(undefined);
  const [password, setValue] = React.useState("");
  const [repeat, setRepeat] = React.useState("");
  const [state, setState] = React.useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const read = () => {
      const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
      // Drop the token from the address bar so history and analytics don't keep it.
      if (found) window.history.replaceState(null, "", window.location.pathname);
      setToken((current) => found ?? current ?? null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (password !== repeat) return setError("The passwords don't match.");
    setError(null);
    setState("saving");
    try {
      await setPassword(token, password);
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again later.");
      setState("idle");
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="items-center gap-2 pt-8 text-center sm:px-8">
        <Logo size="lg" />
        <CardTitle as="h1" className="mt-2 text-2xl">
          Set your password
        </CardTitle>
      </CardHeader>
      <CardContent className="sm:px-8 sm:pb-6">
        {token === undefined ? (
          <p role="status" className="text-center text-sm text-muted-foreground">
            Loading…
          </p>
        ) : token === null ? (
          <p role="alert" className="text-center text-sm">
            This link is incomplete. Open the full link you were sent, or ask for a new one.
          </p>
        ) : state === "done" ? (
          <div className="flex flex-col items-center gap-3 text-sm">
            <p role="status">Your password is set.</p>
            <Button asChild>
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="New password (8+ characters)">
              <PasswordInput
                required
                minLength={8}
                maxLength={256}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setValue(e.target.value)}
              />
            </Field>
            <Field label="Repeat password">
              <PasswordInput
                required
                maxLength={256}
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
            </Field>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={state === "saving"}>
              {state === "saving" ? <LoaderCircle className="animate-spin" /> : null}
              Set password
            </Button>
          </form>
        )}
        <p className="mt-3 text-center text-sm">
          <Link href="/login" className={authLinkClass}>
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
