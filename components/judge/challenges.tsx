"use client";

import { m as motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, CodeXml, Trophy, Play, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

const MOCK_CHALLENGES = [
  {
    id: "p-two-sum",
    title: "Two Sum",
    description: "Given an array of integers and a target, return indices of the two numbers that add up to target.",
    difficulty: "Easy",
    xpReward: 100,
    tags: ["Arrays", "Hash Map"],
    status: "completed",
    completions: 18420,
  },
  {
    id: "p-valid-parens",
    title: "Valid Parentheses",
    description: "Determine if input string containing brackets is correctly ordered and closed.",
    difficulty: "Easy",
    xpReward: 120,
    tags: ["Stack", "Strings"],
    status: "attempted",
    completions: 14210,
  },
  {
    id: "p-reverse-linked-list",
    title: "Reverse a Linked List",
    description: "Given the head of a singly linked list, reverse the list, and return the reversed list.",
    difficulty: "Easy",
    xpReward: 100,
    tags: ["Linked List", "Pointers"],
    status: "available",
    completions: 12543,
  },
  {
    id: "p-max-subarray",
    title: "Maximum Subarray",
    description: "Find the contiguous subarray containing at least one number with the largest sum.",
    difficulty: "Medium",
    xpReward: 250,
    tags: ["Arrays", "Dynamic Programming"],
    status: "available",
    completions: 8920,
  },
];

export function Challenges() {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <PageContainer>
      <div className="mx-auto mb-10 flex max-w-2xl flex-col items-center gap-4 text-center">
        <h1 className="font-display text-h1 text-foreground">
          Hands-on Coding &amp; Architecture Arena
        </h1>
        <p className="text-muted-foreground">
          Solve real problems. Earn XP and climb the season rankings.
        </p>
        <Button asChild>
          <Link href="/judge/p-two-sum">
            <Play className="size-4" />
            Launch Arena Challenge
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <h2 className="flex items-center gap-2 font-display text-h3">
            <CodeXml className="size-5 text-foreground" />
            Problem Set
          </h2>
          {MOCK_CHALLENGES.map((chal, idx) => (
            <motion.div
              key={chal.id}
              initial={reducedMotion ? false : { opacity: 0, x: -20 }}
              animate={reducedMotion ? undefined : { opacity: 1, x: 0 }}
              transition={reducedMotion ? undefined : { duration: 0.3, delay: idx * 0.05 }}
            >
              <Card className="transition-colors hover:border-border-strong">
                <CardContent className="p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant="outline" className="border-border bg-secondary text-foreground">
                        {chal.difficulty}
                      </Badge>
                      {chal.tags.map(tag => (
                        <span key={tag} className="text-caption text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <h3 className="mb-1 flex text-base font-semibold items-center gap-2">
                      {chal.title}
                      {chal.status === "completed" && <CheckCircle2 className="size-4 text-foreground" />}
                    </h3>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{chal.description}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground mb-0.5">Reward</p>
                      <p className="font-semibold text-foreground flex items-center gap-1 text-sm">
                        +{chal.xpReward} XP
                      </p>
                    </div>
                    <Button variant={chal.status === "completed" ? "outline" : "default"} size="sm" className="shrink-0 gap-2" asChild>
                      <Link href={`/judge/${chal.id}`}>
                        {chal.status === "completed" ? "Review" : chal.status === "attempted" ? "Resume" : "Solve"}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Sidebar / Leaderboard Preview */}
        <div className="flex flex-col gap-4">
          <h2 className="flex items-center gap-2 font-display text-h3">
            <Trophy className="size-5 text-foreground" />
            Top Hackers (This Week)
          </h2>
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="space-y-1 p-2">
                {[
                  { rank: 1, name: "Alex Chen", xp: 12450, avatar: "AC" },
                  { rank: 2, name: "Samira Jones", xp: 11200, avatar: "SJ" },
                  { rank: 3, name: "David Kim", xp: 10850, avatar: "DK" },
                  { rank: 4, name: "Elena R.", xp: 9500, avatar: "ER" },
                  { rank: 5, name: "Michael T.", xp: 8900, avatar: "MT" },
                ].map((user) => (
                  <div key={user.rank} className="flex items-center gap-3 rounded-lg p-2.5 transition-colors hover:bg-muted/50">
                    <span className={`w-5 text-center font-mono text-xs font-semibold ${user.rank <= 3 ? "text-foreground font-bold" : "text-muted-foreground"}`}>
                      {user.rank}
                    </span>
                    <Avatar className="size-8 rounded-lg">
                      <AvatarFallback className="rounded-lg text-xs">{user.avatar}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{user.name}</p>
                    </div>
                    <span className="text-xs font-semibold text-mastery">{user.xp}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
