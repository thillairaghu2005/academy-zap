"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  ClipboardList,
  BarChart3,
  BadgeCheck,
  CodeXml,
  Filter,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  LifeBuoy,
  ScrollText,
  ShoppingCart,
  Users,
  UsersRound,
} from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { cn } from "@/lib/utils";
import { isAvailable } from "@/lib/features";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/courses", label: "Courses", icon: BookOpen },
  { href: "/admin/curriculum", label: "Paths & Categories", icon: GitBranch },
  { href: "/admin/labs", label: "Labs", icon: FlaskConical },
  { href: "/admin/problems", label: "Problems", icon: CodeXml },
  { href: "/admin/assessments", label: "Assessments", icon: ClipboardList },
  { href: "/admin/practice", label: "Practice", icon: UsersRound },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/segments", label: "Segments", icon: Filter },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/reviews", label: "Credential reviews", icon: BadgeCheck },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
  { href: "/admin/internships", label: "Internships", icon: Briefcase },
  { href: "/admin/support", label: "Support", icon: LifeBuoy },
] as const;

function AdminNavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-secondary font-semibold text-foreground"
          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
      )}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </Link>
  );
}

/**
 * Admin section navigation — vertical rail on desktop, horizontal scrollable
 * tab strip on mobile (the global shell already owns the top + side nav).
 */
export function AdminSidebar() {
  const pathname = usePathname();
  const { isAdmin } = useSession();
  const items = (isAdmin ? ADMIN_NAV : ADMIN_NAV.filter((i) => i.href === "/admin/internships")).filter(
    (i) => isAvailable(i.href),
  );
  return (
    <nav
      aria-label="Admin sections"
      className="flex gap-1 overflow-x-auto no-scrollbar border-b border-border bg-white px-4 py-2 lg:sticky lg:top-[4.5rem] lg:h-[calc(100dvh-4.5rem)] lg:w-52 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:px-3 lg:py-5"
    >
      <p className="hidden px-3 pb-1.5 pt-1 text-caption text-muted-foreground lg:block">
        Admin
      </p>
      {items.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
        return (
          <AdminNavLink
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            active={active}
          />
        );
      })}
    </nav>
  );
}
