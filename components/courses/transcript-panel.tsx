"use client";

import * as React from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { formatStamp, parseCues, type Cue } from "@/lib/courses/transcript";

/** Chapters and transcript of a video. Lines are buttons when there is a player to seek. */
export function TranscriptPanel({
  transcript,
  chapters,
  onSeek,
}: {
  transcript?: string | null;
  chapters?: string | null;
  onSeek?: (seconds: number) => void;
}) {
  const { preferences } = usePreferences();
  const chapterList = React.useMemo(() => parseCues(chapters ?? ""), [chapters]);
  const lines = React.useMemo(() => parseCues(transcript ?? ""), [transcript]);

  return (
    <>
      {chapterList.length > 0 && (
        <section aria-label="Chapters" className="rounded-lg border border-border bg-card p-4">
          <h3 className="font-display text-base font-semibold">Chapters</h3>
          <CueList cues={chapterList} onSeek={onSeek} />
        </section>
      )}
      {lines.length > 0 && (
        // Learners who prefer reading get it open.
        <details className="rounded-lg border border-border bg-card px-4" open={preferences.default_format === "read"}>
          <summary className="flex min-h-11 cursor-pointer items-center font-display text-base font-semibold">
            Transcript
          </summary>
          <div className="max-h-96 overflow-y-auto pb-3">
            <CueList cues={lines} onSeek={onSeek} />
          </div>
        </details>
      )}
    </>
  );
}

function CueList({ cues, onSeek }: { cues: Cue[]; onSeek?: (seconds: number) => void }) {
  return (
    <ol>
      {cues.map(({ seconds, text }, i) => {
        const line = (
          <>
            {seconds !== null && (
              <span className="w-14 shrink-0 tabular-nums text-muted-foreground">{formatStamp(seconds)}</span>
            )}
            <span className="min-w-0 break-words">{text}</span>
          </>
        );
        return (
          <li key={i}>
            {onSeek && seconds !== null ? (
              <button
                type="button"
                onClick={() => onSeek(seconds)}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-sm hover:bg-surface-2"
              >
                {line}
              </button>
            ) : (
              <p className="flex min-h-9 items-center gap-3 px-2 text-sm">{line}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
