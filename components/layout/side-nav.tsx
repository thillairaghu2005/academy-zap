"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { m as motion, useReducedMotion } from "framer-motion";

import { useQuery } from "@tanstack/react-query";
import { Briefcase, Menu, Search, X } from "lucide-react";

import { cn, getInitials } from "@/lib/utils";
import { listMyInternships } from "@/lib/fixtures/services/internships";
import { sideNavGroups } from "@/lib/navigation";
import { isAvailable } from "@/lib/features";
import { useSession } from "@/components/providers/session-provider";
import { Logo } from "@/components/layout/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { GestureSheet } from "@/components/motion/gesture-sheet";
import { Skeleton } from "@/components/ui/skeleton";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
  unread = false,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onNavigate?: () => void;
  unread?: boolean;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "font-semibold text-foreground"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      {active && !reducedMotion ? (
        <motion.span
          layoutId="active-rail-pill"
          transition={{ type: "spring", bounce: 0, duration: 0.4 }}
          className="absolute inset-0 rounded-xl border border-border bg-secondary"
        />
      ) : active ? (
        <span className="absolute inset-0 rounded-xl border border-border bg-secondary" />
      ) : null}
      <Icon className="relative z-[1] size-4 shrink-0" />
      <span className="relative z-[1] min-w-0 flex-1 truncate">{label}</span>
      {unread ? (
        <span
          aria-hidden="true"
          className="relative z-[1] rounded px-1 text-xs font-semibold text-foreground"
        >
          New
        </span>
      ) : null}
    </Link>
  );
}

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useSession();
  // Workspaces follow the placement, not the role.
  const { data: placements = [] } = useQuery({
    queryKey: ["internships", user?.id, "mine"],
    queryFn: () => listMyInternships(user!),
    enabled: Boolean(user),
  });
  const workspaces = placements.map((p) => ({
    href: `/internship/${p.program_id}`,
    label: placements.length > 1 ? p.title : "My internship",
    icon: Briefcase,
  }));
  const available = sideNavGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => isAvailable(item.href)) }))
    .filter((group) => group.items.length > 0);
  const groups = workspaces.length ? [{ label: "Internship", items: workspaces }, ...available] : available;

  return (
    <nav className="flex flex-col gap-1">
      {groups.map((group) => (
        <div key={group.label}>
            <p className="px-3 pb-1.5 pt-5 text-caption font-semibold uppercase tracking-widest text-muted-foreground">
            {group.label}
          </p>
          {group.items.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={active}
                onNavigate={onNavigate}
              />
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Desktop side rail — hidden below lg, replaced by the mobile sheet */
export function SideNav() {
  const { user } = useSession();
  const pathname = usePathname();

  // Hide the workspace navigation rail when focused on learning a course
  const isLearningCourse = pathname ? /^\/courses\/[^/]+\/learn/.test(pathname) : false;

  if (!user || isLearningCourse) {
    return null;
  }

  return (
    <aside className="no-print frosted-heavy sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 flex-col overflow-y-auto border-r border-border/70 px-3 py-5 lg:flex">
      <div className="mb-2 rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Your workspace</span>
        <span className="mt-0.5 block">Learn, practice, and track progress.</span>
      </div>
      <NavLinks />
    </aside>
  );
}

/** Mobile drawer — trigger lives in the top nav */
export function MobileNav({ variant = "top" }: { variant?: "top" | "bottom" }) {
  const [open, setOpen] = React.useState(false);
  const { user, isLoading } = useSession();
  const pathname = usePathname();
  const moreActive = [
    "/rank",
    "/guilds",
    "/cart",
    "/profile",
    "/settings",
    "/my-learning",
    "/saved",
    "/notes",
    "/calendar",
    "/internship",
    "/internships",
  ].some((href) => pathname === href || pathname.startsWith(`${href}/`));

  if (variant === "bottom") {
    return (
      <>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "relative min-h-14 w-full flex-col gap-1 rounded-lg px-1 text-caption",
            moreActive ? "text-foreground font-semibold" : "text-muted-foreground",
          )}
          aria-label="Open more navigation"
          aria-expanded={open}
          aria-controls="mobile-more-sheet"
          onClick={() => setOpen(true)}
        >
          <Menu className={cn("size-5", moreActive && "stroke-[2.25]")} />
          <span>More</span>
        </Button>
        <GestureSheet
          open={open}
          onOpenChange={setOpen}
          labelledBy="mobile-more-title"
        >
          <div className="flex items-center justify-between px-4 pb-2 pt-3">
            <h2
              id="mobile-more-title"
              className="font-display text-base font-semibold"
            >
              More
            </h2>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              onClick={() => setOpen(false)}
              aria-label="Close more menu"
            >
              <X className="size-4" />
            </Button>
          </div>
          <div className="px-4 pb-6">
            <NavLinks onNavigate={() => setOpen(false)} />
          </div>
        </GestureSheet>
      </>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 p-0">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex h-full flex-col overflow-y-auto px-4 pb-8 pt-5">
          <div className="flex items-center justify-between">
            <Logo />
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              onClick={() => {
                setOpen(false);
                setTimeout(() => window.dispatchEvent(new CustomEvent("zapsters:open-search")), 150);
              }}
              aria-label="Open search"
            >
              <Search className="size-5" />
            </Button>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-card p-3">
            {isLoading ? (
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="mt-1.5 h-3 w-32" />
                </div>
              </div>
            ) : user ? (
              <div className="flex items-center gap-3">
                <Avatar className="size-8">
                  <AvatarFallback className="text-caption">
                    {getInitials(user.display_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{user.display_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </div>
            ) : (
              <Button asChild variant="gradient" size="sm" className="w-full">
                <Link href="/login" onClick={() => setOpen(false)}>
                  Sign in
                </Link>
              </Button>
            )}
          </div>

          <NavLinks onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
