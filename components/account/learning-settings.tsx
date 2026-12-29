"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { PLAYBACK_SPEEDS, type Preferences } from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import { savePreferences } from "@/lib/fixtures/services/account";
import { Checkbox, Field, NativeSelect } from "@/components/instructor/fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { errorText } from "./error-text";
import { SettingsShell } from "./settings-shell";

function PreferencesForm({ saved, user }: { saved: Preferences; user: SessionUser }) {
  const client = useQueryClient();
  const [form, setForm] = React.useState(saved);
  const save = useMutation({
    mutationFn: () => savePreferences(form, user),
    onSuccess: () => client.invalidateQueries({ queryKey: ["account"] }),
  });
  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    save.reset();
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Card>
      <CardContent>
        <form
          className="flex max-w-sm flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <Field label="Default format">
            <NativeSelect
              value={form.default_format}
              onChange={(e) =>
                set("default_format", e.target.value as Preferences["default_format"])
              }
            >
              <option value="watch">Watch</option>
              <option value="read">Read</option>
            </NativeSelect>
          </Field>
          <Field label="Playback speed">
            <NativeSelect
              value={form.playback_speed}
              onChange={(e) => set("playback_speed", Number(e.target.value))}
            >
              {PLAYBACK_SPEEDS.map((speed) => (
                <option key={speed} value={speed}>
                  {speed}x
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Font size">
            <NativeSelect
              value={form.font_size}
              onChange={(e) => set("font_size", e.target.value as Preferences["font_size"])}
            >
              <option value="default">Default</option>
              <option value="large">Large</option>
              <option value="larger">Larger</option>
            </NativeSelect>
          </Field>
          <Checkbox
            label="Captions on"
            checked={form.captions}
            onChange={(e) => set("captions", e.target.checked)}
          />
          <Checkbox
            label="Reduce motion"
            checked={form.reduced_motion}
            onChange={(e) => set("reduced_motion", e.target.checked)}
          />
          {save.error ? (
            <p role="alert" className="text-small text-destructive">
              {errorText(save.error)}
            </p>
          ) : null}
          {save.isSuccess ? (
            <p role="status" className="text-small">
              Saved.
            </p>
          ) : null}
          <Button type="submit" className="w-fit" disabled={save.isPending}>
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function LearningSettings() {
  return (
    <SettingsShell>
      {(account, user) => (
        <>
          <PreferencesForm saved={account.preferences} user={user} />
          <Link
            href="/onboarding"
            className="inline-flex min-h-11 w-fit items-center text-small font-medium underline underline-offset-4"
          >
            Retake the starting quiz
          </Link>
        </>
      )}
    </SettingsShell>
  );
}
