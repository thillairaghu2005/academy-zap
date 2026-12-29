"use client";

import Link from "next/link";
import { Clock3, Languages, MessageCircle, ShieldCheck, Star, Users } from "lucide-react";

import type { InstructorProfile } from "@/lib/contracts/instructor";
import type { Mentor } from "@/lib/contracts/practice";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getInitials } from "@/lib/utils";

/** The figures are demo data only: the backend has none, so they are left out there. */
type Stats = Partial<
  Pick<InstructorProfile, "verified" | "students_taught" | "average_rating" | "response_time" | "courses_taught">
>;

export function InstructorCard({ mentor }: { mentor: Mentor & Stats }) {
  return (
    <Card id="instructor-profile">
      <CardHeader className="border-b border-border">
        <div className="flex items-start gap-3">
          <Avatar className="size-12"><AvatarFallback>{getInitials(mentor.name)}</AvatarFallback></Avatar>
          <div className="min-w-0 flex-1">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">{mentor.name}{mentor.verified ? <Badge variant="secondary"><ShieldCheck aria-hidden="true" /> Verified mentor</Badge> : null}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{[mentor.role, mentor.company].filter(Boolean).join(" · ")}</p>
            {mentor.years_experience ? <p className="mt-1 text-xs text-muted-foreground">{mentor.years_experience} years experience</p> : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 p-5">
        <p className="text-sm leading-relaxed text-muted-foreground">{mentor.bio}</p>
        <div className="flex flex-wrap gap-1.5">{mentor.skills.map((tag) => <Badge key={tag} variant="outline">{tag}</Badge>)}</div>
        <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
          {mentor.students_taught !== undefined ? <span className="flex items-center gap-1.5"><Users className="size-3.5" /> {mentor.students_taught.toLocaleString()} students</span> : null}
          {mentor.average_rating !== undefined ? <span className="flex items-center gap-1.5"><Star className="size-3.5 fill-foreground text-foreground" /> {mentor.average_rating.toFixed(1)} average</span> : null}
          {mentor.languages.length ? <span className="flex items-center gap-1.5"><Languages className="size-3.5" /> {mentor.languages.join(", ")}</span> : null}
          {mentor.response_time ? <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" /> {mentor.response_time}</span> : null}
        </div>
        {mentor.office_hours ? <p className="text-xs text-muted-foreground">Office hours: <span className="font-medium text-foreground">{mentor.office_hours}</span></p> : null}
        <Button asChild><Link href={`/support/new?mentor=${encodeURIComponent(mentor.name)}`}><MessageCircle /> Ask mentor</Link></Button>
        {mentor.courses_taught !== undefined ? <div className="flex gap-3 text-xs text-muted-foreground"><span>{mentor.courses_taught} courses taught</span></div> : null}
      </CardContent>
    </Card>
  );
}
