"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";

import { requestPasswordReset, resetPassword } from "@/lib/fixtures/services/account";
import { Field } from "@/components/instructor/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthCard } from "./auth-card";
import { errorText } from "./error-text";
import { useHashToken } from "./use-hash-token";

export function ResetForm() {
  const token = useHashToken();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [repeat, setRepeat] = React.useState("");
  const request = useMutation({ mutationFn: () => requestPasswordReset(email) });
  const reset = useMutation({ mutationFn: () => resetPassword(token!, password) });
  const mismatch = repeat !== "" && password !== repeat;
  const error = request.error ?? reset.error;

  const body = () => {
    if (token === undefined) {
      return (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Loading…
        </p>
      );
    }
    if (reset.isSuccess) {
      return (
        <p role="status" className="text-center text-sm">
          Your password is changed and every device is signed out.
        </p>
      );
    }
    if (request.isSuccess) {
      return (
        <p role="status" className="text-center text-sm">
          If an account uses that address, a reset link is on its way. It works once, for one hour.
        </p>
      );
    }
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!token) request.mutate();
          else if (password === repeat) reset.mutate();
        }}
      >
        {token ? (
          <>
            <Field label="New password (8+ characters)">
              <PasswordInput
                required
                minLength={8}
                maxLength={256}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
          </>
        ) : (
          <Field label="Email">
            <Input
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
        )}
        {mismatch || error ? (
          <p role="alert" className="text-sm text-destructive">
            {mismatch ? "The passwords don't match." : errorText(error)}
          </p>
        ) : null}
        <Button type="submit" disabled={request.isPending || reset.isPending}>
          {token ? "Set new password" : "Send reset link"}
        </Button>
      </form>
    );
  };

  return <AuthCard title="Reset your password">{body()}</AuthCard>;
}
