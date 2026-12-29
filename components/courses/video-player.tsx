"use client";

import * as React from "react";
import videojs from "video.js";
import "video.js/dist/video-js.css";
import type Player from "video.js/dist/types/player";

import { reportPosition, sourceType } from "@/lib/courses/playback";

const REPORT_EVERY_SECONDS = 10;

interface VideoPlayerProps {
  /** Signed MP4 or HLS URL. A new one is swapped in without losing the position. */
  src: string;
  /** Changes when the URL was fetched again, even if it came back identical. */
  version: number;
  captionsUrl: string | null;
  startSeconds: number;
  durationSeconds: number;
  /** Learner preferences, applied when the player first loads. */
  speed: number;
  captionsOn: boolean;
  onPosition: (seconds: number) => void;
  onError: () => void;
  /** Jump to a moment and play; a new object jumps again. */
  seek?: { seconds: number } | null;
}

/** video.js wrapper. Mount one per lesson (key it by lesson id). */
export function VideoPlayer(props: VideoPlayerProps) {
  const { src, version, captionsUrl, startSeconds, seek } = props;
  const boxRef = React.useRef<HTMLDivElement>(null);
  const playerRef = React.useRef<Player | null>(null);
  const trackRef = React.useRef<{ track: TextTrack } | null>(null);
  const timeRef = React.useRef(startSeconds);
  const sentRef = React.useRef(startSeconds);
  const startedRef = React.useRef(false);
  const propsRef = React.useRef(props);
  React.useEffect(() => {
    propsRef.current = props;
  });

  React.useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Created here, not in JSX: dispose() removes the element from the DOM.
    const video = document.createElement("video");
    video.className = "video-js vjs-big-play-centered";
    video.playsInline = true;
    // A cross-origin <track> only loads in CORS mode. Left off without captions.
    if (propsRef.current.captionsUrl) video.crossOrigin = "anonymous";
    box.appendChild(video);
    const player = videojs(video, {
      controls: true,
      fluid: true,
      preload: "auto",
      playbackRates: [0.75, 1, 1.25, 1.5, 1.75, 2],
    });
    playerRef.current = player;
    startedRef.current = false;
    trackRef.current = null;

    const report = (ended = false) => {
      const seconds = reportPosition(timeRef.current, propsRef.current.durationSeconds, ended);
      if (!ended && seconds <= sentRef.current) return;
      sentRef.current = seconds;
      propsRef.current.onPosition(seconds);
    };
    const loaded = () => player.readyState() >= 1 && !player.error();

    player.on("loadedmetadata", () => {
      if (timeRef.current > 0) player.currentTime(timeRef.current);
    });
    player.on("timeupdate", () => {
      if (!loaded()) return;
      timeRef.current = player.currentTime() ?? 0;
      const duration = propsRef.current.durationSeconds;
      const seconds = reportPosition(timeRef.current, duration);
      if (seconds - sentRef.current >= REPORT_EVERY_SECONDS || seconds === duration) report();
    });
    player.on("pause", () => {
      if (loaded() && !player.ended()) report();
    });
    player.on("ended", () => report(true));
    player.on("error", () => propsRef.current.onError());

    return () => {
      report();
      player.dispose();
      playerRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const playing = !player.paused();
    // A swapped URL keeps what the learner chose in the player; the first one uses preferences.
    const started = startedRef.current;
    const rate = started ? (player.playbackRate() ?? 1) : propsRef.current.speed;
    const captionsMode = started
      ? trackRef.current?.track.mode
      : propsRef.current.captionsOn
        ? "showing"
        : "disabled";
    player.error(null as unknown as undefined); // null clears it; the types omit that
    player.src({ src, type: sourceType(src) });
    if (trackRef.current) player.removeRemoteTextTrack(trackRef.current.track as unknown as Parameters<Player["removeRemoteTextTrack"]>[0]);
    trackRef.current = captionsUrl
      ? (player.addRemoteTextTrack(
          { kind: "captions", src: captionsUrl, srclang: "en", label: "English" },
          true,
        ) as unknown as { track: TextTrack })
      : null;
    player.one("loadedmetadata", () => {
      startedRef.current = true;
      if (trackRef.current && captionsMode) trackRef.current.track.mode = captionsMode;
      player.playbackRate(rate);
      if (playing) void player.play()?.catch(() => {});
    });
  }, [src, version, captionsUrl]);

  React.useEffect(() => {
    const player = playerRef.current;
    if (!player || !seek) return;
    player.currentTime(seek.seconds);
    void player.play()?.catch(() => {});
    boxRef.current?.scrollIntoView({ block: "nearest" });
  }, [seek]);

  return <div ref={boxRef} className="w-full" />;
}
