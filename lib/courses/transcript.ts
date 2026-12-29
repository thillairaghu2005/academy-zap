export interface Cue {
  /** Null for text that comes before any timestamp. */
  seconds: number | null;
  text: string;
}

const STAMP = /^\[?(?:(\d{1,2}):)?(\d{1,3}):(\d{2})(?:[.,]\d+)?\]?/;

const toSeconds = (m: RegExpMatchArray) => Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);

/** "0:00 text" lines (transcripts and chapters), or a pasted .vtt/.srt file. */
export function parseCues(source: string): Cue[] {
  const cues: Cue[] = [];
  const lines = source.split(/\r?\n/).map((line) => line.trim());
  const subtitles = lines.some((line) => line.includes("-->"));
  for (const [i, line] of lines.entries()) {
    // Subtitle files: skip the header, blank lines and cue numbers or ids.
    if (!line || (subtitles && (line.startsWith("WEBVTT") || lines[i + 1]?.includes("-->")))) continue;
    const stamp = line.match(STAMP);
    const rest = stamp ? line.slice(stamp[0].length).replace(/^\s*[-–|]?\s*/, "") : line;
    const text = subtitles && line.includes("-->") ? "" : rest.replace(/<[^>]+>/g, "");
    if (stamp) cues.push({ seconds: toSeconds(stamp), text });
    else if (cues.length) {
      const last = cues[cues.length - 1]!;
      last.text = `${last.text} ${text}`.trim();
    } else cues.push({ seconds: null, text });
  }
  return cues.filter((cue) => cue.text);
}

export function formatStamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
