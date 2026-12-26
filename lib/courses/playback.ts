/** MIME type for a playback URL. Signed URLs carry a query string, so only the path counts. */
export function sourceType(url: string): "application/x-mpegURL" | "video/mp4" {
  return /\.m3u8$/i.test(url.split(/[?#]/)[0] ?? "") ? "application/x-mpegURL" : "video/mp4";
}

/**
 * Seconds to report for a video. The server completes a lesson when this reaches the stored
 * duration and rejects anything beyond it, and the file's real length can differ by a fraction:
 * an ended video is exactly the duration, everything else is floored and capped.
 */
export function reportPosition(current: number, duration: number, ended = false): number {
  if (ended) return duration;
  return Number.isFinite(current) ? Math.min(duration, Math.max(0, Math.floor(current))) : 0;
}

/** Where to resume: the saved position, unless it is at (or past) the end. */
export function resumePosition(saved: number, duration: number): number {
  return saved > 0 && saved < duration - 5 ? saved : 0;
}
