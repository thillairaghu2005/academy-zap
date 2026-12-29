"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Download } from "lucide-react";

import { LearnerPage, Loaded } from "@/components/learner/page";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/contracts/session";
import {
  getWorkspace,
  listMyApplications,
  listMyInternships,
} from "@/lib/fixtures/services/internships";
import { formatLongEnglishDate, formatNotificationTime } from "@/lib/format";
import { downloadFile, toIcs, type CalendarEvent } from "@/lib/learner-export";

/** Only dates that exist: internship tasks, program start and end, and scheduled next steps. */
async function listEvents(user: SessionUser): Promise<CalendarEvent[]> {
  const [applications, placements] = await Promise.all([
    listMyApplications(user),
    listMyInternships(user),
  ]);
  const workspaces = await Promise.all(placements.map((p) => getWorkspace(user, p.program_id)));
  const events: CalendarEvent[] = applications.flatMap((a) =>
    a.next_step_at && a.stage !== "rejected"
      ? [
          {
            id: `step-${a.id}`,
            title: a.next_step || "Internship next step",
            detail: a.program_title,
            date: a.next_step_at,
            href: "/internships/applications",
          },
        ]
      : [],
  );
  for (const space of workspaces) {
    const home = `/internship/${space.program_id}`;
    events.push(
      { id: `start-${space.application_id}`, title: "Internship starts", detail: space.title, date: space.starts_on, href: home },
      { id: `end-${space.application_id}`, title: "Internship ends", detail: space.title, date: space.ends_on, href: home },
      ...space.tasks.map((task) => ({
        id: `task-${task.id}`,
        title: `Due: ${task.title}`,
        detail: task.status === "done" ? `${space.title} (done)` : space.title,
        date: task.due_on,
        href: `${home}/tasks/${task.id}`,
      })),
    );
  }
  return events.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** A date without a time is that day wherever the reader is, not midnight UTC. */
const when = (date: string) =>
  date.length === 10 ? formatLongEnglishDate(`${date}T00:00:00`) : formatNotificationTime(date);

const download = (events: CalendarEvent[]) =>
  downloadFile("zapsters.ics", "text/calendar", toIcs(events));

export function CalendarClient() {
  return (
    <LearnerPage title="Calendar" description="Your deadlines and scheduled dates.">
      {(user) => <Events user={user} />}
    </LearnerPage>
  );
}

function Events({ user }: { user: SessionUser }) {
  const events = useQuery({ queryKey: ["calendar", user.id], queryFn: () => listEvents(user) });
  const today = new Date().setHours(0, 0, 0, 0);
  const at = (e: CalendarEvent) => Date.parse(e.date.length === 10 ? `${e.date}T00:00:00` : e.date);
  const all = events.data ?? [];
  const groups = [
    { title: "Upcoming", events: all.filter((e) => at(e) >= today) },
    { title: "Past", events: all.filter((e) => at(e) < today).reverse() },
  ];

  return (
    <Loaded queries={[events]}>
      {all.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No dates yet"
          description="Internship task deadlines and scheduled steps appear here."
          primaryAction={
            <Button asChild>
              <Link href="/internships">See internships</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          <Button variant="outline" onClick={() => download(all)}>
            <Download />
            Download .ics
          </Button>
          {groups.map(
            (group) =>
              group.events.length > 0 && (
                <section key={group.title} className="space-y-3">
                  <h2 className="font-display text-h3">{group.title}</h2>
                  <ul className="space-y-2">
                    {group.events.map((event) => (
                      <li
                        key={event.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"
                      >
                        <Link
                          href={event.href}
                          className="min-h-11 min-w-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="block text-sm text-muted-foreground">{when(event.date)}</span>
                          <span className="block break-words font-medium">{event.title}</span>
                          <span className="block text-sm text-muted-foreground">{event.detail}</span>
                        </Link>
                        <Button variant="ghost" size="sm" onClick={() => download([event])}>
                          Add to calendar<span className="sr-only">: {event.title}</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </div>
      )}
    </Loaded>
  );
}
