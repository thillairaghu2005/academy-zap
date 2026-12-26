import { describe, expect, it } from "vitest";

import { reportPosition, resumePosition, sourceType } from "@/lib/courses/playback";

describe("playback helpers", () => {
  it("detects HLS and MP4 behind signed query strings", () => {
    expect(sourceType("https://cdn.test/a/index.m3u8?Signature=x.mp4")).toBe("application/x-mpegURL");
    expect(sourceType("http://localhost:9000/b/a.mp4?X-Amz-Signature=.m3u8")).toBe("video/mp4");
  });

  it("keeps reported positions within the lesson, exact at the end", () => {
    expect(reportPosition(59.9, 60)).toBe(59);
    expect(reportPosition(60.4, 60)).toBe(60);
    expect(reportPosition(59.2, 60, true)).toBe(60);
    expect(reportPosition(Number.NaN, 60)).toBe(0);
  });

  it("restarts a video saved near its end", () => {
    expect(resumePosition(30, 60)).toBe(30);
    expect(resumePosition(58, 60)).toBe(0);
  });
});
