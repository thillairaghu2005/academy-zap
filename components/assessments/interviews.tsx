"use client";

import Link from "next/link";
import { m as motion, useReducedMotion } from "framer-motion";
import { Users, Database, Code, MessageSquare, Video, ArrowRight, Clock, CalendarClock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";

const INTERVIEW_FORMATS = [
  {
    id: "int-1",
    type: "Data Structures & Algorithms",
    description: "45-minute live coding session focused on problem-solving, code quality, and technical communication.",
    icon: Code,
    duration: "45 min",
    format: "Video + Code Editor",
  },
  {
    id: "int-2",
    type: "System Design",
    description: "60-minute architecture discussion focused on scalability, trade-offs, and component design.",
    icon: Database,
    duration: "60 min",
    format: "Video + Whiteboard",
  },
  {
    id: "int-3",
    type: "Behavioral & Leadership",
    description: "30-minute experience discussion focused on structured STAR responses and engineering judgment.",
    icon: MessageSquare,
    duration: "30 min",
    format: "Video only",
  },
];

export function Interviews() {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <PageContainer className="pt-8 sm:pt-10">
      <div className="mb-10 max-w-2xl">
        <div className="flex items-center gap-2 mb-3">
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground uppercase tracking-wider">
            <Users className="size-3.5" aria-hidden="true" />
            1-on-1 Sessions
          </span>
        </div>
        <h1 className="font-display text-h1">
          Mock Interviews
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Prepare for technical interviews with structured practice. Live peer-to-peer and mentor-led interview scheduling is coming soon.
        </p>
      </div>

      <div className="mb-12 rounded-2xl border border-border bg-surface-1 p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            Scheduling unavailable
          </div>
          <h2 className="text-xl font-semibold mb-1.5">Live Interview Rooms Are Coming Soon</h2>
          <p className="text-sm text-muted-foreground">
            Peer matching and live video interview rooms are not yet active. In the meantime, practice timed problems in the Coding Judge or connect with mentors directly.
          </p>
        </div>
        <div className="shrink-0 w-full md:w-auto flex flex-wrap gap-3">
          <Button variant="outline" asChild>
            <Link href="/mentors">Browse mentors</Link>
          </Button>
          <Button asChild>
            <Link href="/judge">
              Practice in Judge
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <h2 className="text-xl font-semibold mb-6">Planned Interview Formats</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {INTERVIEW_FORMATS.map((interview, idx) => {
          const Icon = interview.icon;
          return (
            <motion.div
              key={interview.id}
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={reducedMotion ? undefined : { duration: 0.4, delay: idx * 0.1 }}
              className="h-full"
            >
              <Card className="h-full flex flex-col">
                <CardHeader>
                  <Icon className="size-6 text-foreground mb-3" aria-hidden="true" />
                  <CardTitle className="text-lg">{interview.type}</CardTitle>
                  <CardDescription>{interview.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 pb-4">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground flex items-center gap-2"><Clock className="size-4" aria-hidden="true" /> Duration</span>
                      <span className="font-medium">{interview.duration}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground flex items-center gap-2"><Video className="size-4" aria-hidden="true" /> Format</span>
                      <span className="font-medium">{interview.format}</span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="mt-auto border-t border-border/60 pt-4">
                  <p className="text-xs text-muted-foreground font-medium">
                    Available when live scheduling launches
                  </p>
                </CardFooter>
              </Card>
            </motion.div>
          );
        })}
      </div>
    </PageContainer>
  );
}
