"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  CalendarDays,
  ChevronDown,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Settings,
  ShieldCheck,
  StickyNote,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DemoSettings } from "@/components/demo/demo-settings";
import { useSession } from "@/components/providers/session-provider";
import { getInitials } from "@/lib/utils";
import { isAvailable, REAL_BACKEND } from "@/lib/features";

export function UserMenu() {
  const { user, isAdmin, isInstructor, logout } = useSession();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = React.useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2.5 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Account menu"
        >
          <Avatar className="size-7">
            {user.avatar_url ? (
              <AvatarImage src={user.avatar_url} alt={user.display_name} />
            ) : (
              <AvatarFallback className="text-caption">
                {getInitials(user.display_name)}
              </AvatarFallback>
            )}
          </Avatar>
          <span className="hidden text-sm font-medium text-foreground sm:block">
            {user.display_name.split(" ")[0] ?? user.display_name}
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>
          <div className="flex flex-col gap-0.5">
            <span className="truncate text-sm font-medium">{user.display_name}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">
              {user.email}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isAvailable("/profile") && (
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <UserRound />
              Profile &amp; preferences
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/my-learning">
            <GraduationCap />
            My learning
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/notes">
            <StickyNote />
            Notes
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/calendar">
            <CalendarDays />
            Calendar
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/rank">
            <Trophy />
            Rank ladder
          </Link>
        </DropdownMenuItem>
        {isAvailable("/guilds") && (
          <DropdownMenuItem asChild>
            <Link href="/guilds">
              <Users />
              Guilds
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/support">
            <LifeBuoy />
            Support
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />

        {/* Close the menu before opening the settings dialog so the two
            portals never stack (demo settings is a full Dialog). */}
        {!REAL_BACKEND && <DemoSettings onOpenChange={(open) => { if (open) setMenuOpen(false); }} />}
        {isInstructor && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/instructor">
                <Users />
                Instructor portal
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/internships">
                <Briefcase />
                Manage internships
              </Link>
            </DropdownMenuItem>
          </>
        )}
        {isAdmin && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <ShieldCheck />
                Admin console
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={handleLogout}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
