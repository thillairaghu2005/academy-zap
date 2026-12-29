"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";

import type { Account } from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import { deleteAccount, exportData } from "@/lib/fixtures/services/account";
import { Checkbox, Field } from "@/components/instructor/fields";
import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { errorText } from "./error-text";
import { SettingsShell } from "./settings-shell";

function download(data: Record<string, unknown>): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "my-zapsters-data.json";
  link.click();
  URL.revokeObjectURL(url);
}

function PrivacyCards({ account, user }: { account: Account; user: SessionUser }) {
  const { logout } = useSession();
  const [password, setPassword] = React.useState("");
  const [sure, setSure] = React.useState(false);
  const exporting = useMutation({ mutationFn: () => exportData(user), onSuccess: download });
  const remove = useMutation({
    mutationFn: () => deleteAccount(password, user),
    onSuccess: async () => {
      await logout().catch(() => undefined);
      // A full load, so no cached data of the deleted account stays in memory.
      window.location.assign("/");
    },
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Export my data</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-small">
          <p>A JSON file with your account and learning records.</p>
          {exporting.error ? (
            <p role="alert" className="text-destructive">
              {errorText(exporting.error)}
            </p>
          ) : null}
          <Button
            variant="outline"
            className="w-fit"
            onClick={() => exporting.mutate()}
            disabled={exporting.isPending}
          >
            Download
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Delete my account</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex max-w-sm flex-col gap-4 text-small"
            onSubmit={(e) => {
              e.preventDefault();
              remove.mutate();
            }}
          >
            <p>
              This cannot be undone. Your name and email are removed and you are signed out
              everywhere. Records such as orders, submissions and certificates are kept without
              your name or email.
            </p>
            {account.has_password ? (
              <Field label="Your password">
                <PasswordInput
                  required
                  maxLength={256}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            ) : null}
            <Checkbox
              label="I want to delete my account"
              required
              checked={sure}
              onChange={(e) => setSure(e.target.checked)}
            />
            {remove.error ? (
              <p role="alert" className="text-destructive">
                {errorText(remove.error)}
              </p>
            ) : null}
            <Button
              type="submit"
              variant="destructive"
              className="w-fit"
              disabled={!sure || remove.isPending}
            >
              Delete account
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

export function PrivacySettings() {
  return (
    <SettingsShell>
      {(account, user) => <PrivacyCards account={account} user={user} />}
    </SettingsShell>
  );
}
