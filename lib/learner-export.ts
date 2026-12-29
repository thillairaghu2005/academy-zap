/** Files the learner can take away: notes as Markdown, dates as an .ics calendar. */
import type { LessonNote } from "@/lib/contracts/learner";

export interface CalendarEvent {
  id: string;
  title: string;
  detail: string;
  /** `YYYY-MM-DD` for an all-day event, otherwise an ISO date and time. */
  date: string;
  href: string;
}

export function timestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function lessonHref(courseId: string, lessonId: string, seconds?: number | null): string {
  const at = seconds ? `&t=${seconds}` : "";
  return `/courses/${courseId}/learn?lesson=${lessonId}${at}`;
}

export function notesToMarkdown(notes: LessonNote[], origin: string): string {
  const lessons = new Map<string, LessonNote[]>();
  for (const note of notes) {
    lessons.set(note.lesson_id, [...(lessons.get(note.lesson_id) ?? []), note]);
  }
  const parts = [...lessons.values()].map((group) => {
    const [first] = group as [LessonNote];
    const items = [...group]
      .sort((a, b) => (a.position_seconds ?? 0) - (b.position_seconds ?? 0))
      .map((n) => {
        const link = origin + lessonHref(n.course_id, n.lesson_id, n.position_seconds);
        const label = n.position_seconds === null ? "Lesson" : timestamp(n.position_seconds);
        return `[${label}](${link})\n\n${n.body}`;
      });
    return `## ${first.course_title}: ${first.lesson_title}\n\n${items.join("\n\n")}`;
  });
  return `# Notes\n\n${parts.join("\n\n")}\n`;
}

const icsText = (value: string) =>
  value.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
const icsStamp = (value: Date) => value.toISOString().replace(/[-:]|\.\d{3}/g, "");

export function toIcs(events: CalendarEvent[], now = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Zapsters Academy//Calendar//EN"];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@zapsters-academy`,
      `DTSTAMP:${icsStamp(now)}`,
      event.date.length === 10
        ? `DTSTART;VALUE=DATE:${event.date.replaceAll("-", "")}`
        : `DTSTART:${icsStamp(new Date(event.date))}`,
      `SUMMARY:${icsText(event.title)}`,
      `DESCRIPTION:${icsText(event.detail)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  // RFC 5545: long lines continue on the next one after a space.
  return lines.map((line) => line.match(/.{1,60}/gu)?.join("\r\n ") ?? line).join("\r\n") + "\r\n";
}

export function downloadFile(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
