import type { Metadata } from "next";

import { CalendarClient } from "@/components/learner/calendar-client";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Your deadlines and scheduled dates.",
};

export default function CalendarPage() {
  return <CalendarClient />;
}
