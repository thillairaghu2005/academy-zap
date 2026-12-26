"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { toast } from "sonner";

import { useSession } from "@/components/providers/session-provider";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonCard } from "@/components/shared/skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/instructor/fields";
import { apiErrorMessage } from "@/lib/api/client";
import type { Checkin, Criterion, Score, UploadedFile } from "@/lib/contracts/internships";
import type { SessionUser } from "@/lib/contracts/session";
import { formatLongEnglishDate, formatSupportDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A date-only value ("2026-01-05") is a local day, not UTC midnight. */
export const formatDay = (value: string) =>
  formatLongEnglishDate(value.length === 10 ? `${value}T00:00:00` : value);

const LABELS: Record<string, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offer: "Offer",
  accepted: "Accepted",
  rejected: "Rejected",
  todo: "To do",
  in_progress: "In progress",
  in_review: "In review",
  done: "Done",
  approved: "Approved",
  changes_requested: "Changes requested",
  low: "Low",
  medium: "Medium",
  high: "High",
  draft: "Draft",
  open: "Open",
  closed: "Closed",
  repo: "Repository link",
  url: "Link",
  file: "File",
  writeup: "Write-up",
  doc: "Document",
  link: "Link",
  recording: "Recording",
  course: "Course",
  announcement: "Announcement",
  midterm: "Mid-term",
  final: "Final",
  self: "Self-review",
};
export const label = (value: string) => LABELS[value] ?? value;

export const Tag = ({ children }: { children: React.ReactNode }) => (
  <Badge variant="outline">{children}</Badge>
);

export const card = "rounded-lg border border-border bg-card p-4";

/** A query for the signed-in user. Everything here sits under the "internships" key. */
export function useActorQuery<T>(key: unknown[], load: (actor: SessionUser) => Promise<T>) {
  const { user } = useSession();
  return useQuery({
    queryKey: ["internships", user?.id, ...key],
    queryFn: () => load(user!),
    enabled: Boolean(user),
    retry: false,
  });
}

/** Run a change, say so, and refetch the internship data. */
export function useAct() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ run }: { run: (actor: SessionUser) => Promise<unknown>; done: string }) =>
      run(user!),
    onSuccess: (_result, { done }) => {
      toast.success(done);
      return queryClient.invalidateQueries({ queryKey: ["internships"] });
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  return {
    pending: mutation.isPending,
    act: (run: (actor: SessionUser) => Promise<unknown>, done: string, then?: () => void) =>
      mutation.mutate({ run, done }, { onSuccess: then }),
  };
}

export function Load<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => React.ReactNode;
}) {
  if (query.isError) {
    return (
      <ErrorState message={apiErrorMessage(query.error)} onRetry={() => void query.refetch()} />
    );
  }
  if (query.data === undefined) {
    return (
      <div role="status" aria-label="Loading">
        <SkeletonCard className="h-32" />
      </div>
    );
  }
  return children(query.data);
}

export function Heading({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="break-words font-display text-h1">{title}</h1>
        {sub ? <p className="mt-1 text-sm text-muted-foreground">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function TabLinks({ tabs, current, name }: { tabs: [string, string][]; current: string; name: string }) {
  return (
    <nav aria-label={name} className="no-print mb-6 flex flex-wrap gap-1.5">
      {tabs.map(([href, text]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-md border bg-card px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
            href === current
              ? "border-foreground font-medium text-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}

/** Opens a download link that is only known after asking the server. */
export function DownloadButton({ get, children }: { get: (actor: SessionUser) => Promise<string>; children: React.ReactNode }) {
  const { user } = useSession();
  const open = async () => {
    try {
      const link = document.createElement("a");
      link.href = await get(user!);
      link.download = "";
      link.target = "_blank";
      link.rel = "noopener";
      link.click();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={open}>
      {children}
    </Button>
  );
}

/** Uploads as soon as a file is picked and hands back its key. */
export function FileField({
  label: text,
  accept,
  upload,
  onUploaded,
}: {
  label: string;
  accept: string;
  upload: (file: File, onProgress: (percent: number) => void) => Promise<UploadedFile>;
  onUploaded: (file: UploadedFile | null) => void;
}) {
  const [status, setStatus] = React.useState("");
  const [error, setError] = React.useState("");
  return (
    <div className="flex flex-col gap-1">
      <Field label={text}>
        <Input
          type="file"
          accept={accept}
          className="py-2"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            onUploaded(null);
            setError("");
            setStatus("");
            if (!file) return;
            try {
              onUploaded(await upload(file, (p) => setStatus(`Uploading ${p}%`)));
              setStatus("Uploaded.");
            } catch (cause) {
              setStatus("");
              setError(apiErrorMessage(cause));
            }
          }}
        />
      </Field>
      <p role="status" className="text-small text-muted-foreground">{status}</p>
      {error ? <p role="alert" className="text-small font-medium text-destructive">{error}</p> : null}
    </div>
  );
}

/** Score inputs named `score:<criterion>`; read them back with `readScores`. */
export function RubricFields({ rubric, values = [], required }: { rubric: Criterion[]; values?: Score[]; required?: boolean }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {rubric.map((criterion) => (
        <Field key={criterion.name} label={`${criterion.name} (out of ${criterion.max})`}>
          <Input
            type="number"
            name={`score:${criterion.name}`}
            min={0}
            max={criterion.max}
            step="any"
            required={required}
            defaultValue={values.find((v) => v.name === criterion.name)?.score}
          />
        </Field>
      ))}
    </div>
  );
}

export const readScores = (form: FormData, rubric: Criterion[]): Score[] =>
  rubric.flatMap(({ name }) => {
    const value = form.get(`score:${name}`);
    return value ? [{ name, score: Number(value) }] : [];
  });

/** Native form: `onSubmit` receives its FormData. */
export function Form({
  onSubmit,
  className,
  ...props
}: Omit<React.ComponentProps<"form">, "onSubmit"> & {
  onSubmit: (data: FormData, form: HTMLFormElement) => void;
}) {
  return (
    <form
      className={cn("flex min-w-0 flex-col gap-4", className)}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget), event.currentTarget);
      }}
      {...props}
    />
  );
}

export const str = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
export const lines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);

export function ScoreList({ scores }: { scores: (Score & { max?: number })[] }) {
  if (!scores.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-small text-muted-foreground">
      {scores.map((s) => (
        <li key={s.name}>
          {s.name}: {s.score}
          {s.max ? ` / ${s.max}` : ""}
        </li>
      ))}
    </ul>
  );
}

export function CheckinThread({
  checkin,
  pending,
  onReply,
}: {
  checkin: Checkin;
  pending: boolean;
  onReply: (body: string, done: () => void) => void;
}) {
  return (
    <article className={card}>
      <h3 className="font-medium">
        Week {checkin.week}{" "}
        <span className="text-small font-normal text-muted-foreground">
          · {formatSupportDateTime(checkin.created_at)}
        </span>
      </h3>
      <dl className="mt-2 grid gap-2 text-sm">
        {(
          [
            ["Done", checkin.done],
            ["Next", checkin.next],
            ["Blockers", checkin.blockers],
          ] as const
        ).map(([term, value]) =>
          value ? (
            <div key={term}>
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="whitespace-pre-wrap break-words">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {checkin.replies.length ? (
        <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3 text-sm">
          {checkin.replies.map((reply) => (
            <li key={`${reply.created_at}-${reply.author_name}`} className="break-words">
              <span className="font-medium">{reply.author_name}</span>
              {reply.staff ? " (mentor)" : ""}: <span className="whitespace-pre-wrap">{reply.body}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Form
        className="mt-3 flex-row items-end gap-2"
        onSubmit={(data, form) => onReply(str(data, "body"), () => form.reset())}
      >
        <Textarea name="body" required rows={1} maxLength={5000} aria-label={`Reply to week ${checkin.week}`} placeholder="Reply" className="min-h-11" />
        <Button type="submit" variant="outline" disabled={pending}>
          Reply
        </Button>
      </Form>
    </article>
  );
}
