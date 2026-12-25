"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Menu } from "lucide-react";

import { ZArtwork } from "@/components/shared/color-blocks";
import { Logo } from "@/components/layout/logo";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSession } from "@/components/providers/session-provider";
import { cn } from "@/lib/utils";
import { DEFAULT_LEARNING_PATHS } from "@/lib/data/learning-paths";
import { searchCatalog } from "@/lib/fixtures/services/content";

const links = [
  { href: "/learning-paths", label: "Learning Paths" },
  { href: "/courses", label: "Courses" },
  { href: "/labs", label: "Virtual Labs" },
  { href: "/judge", label: "Code Judge" },
  { href: "/assessments", label: "Assessments" },
] as const;

type MenuItem = { href: string; title: string; detail: string; category: string };

const menus: Record<string, { heading: string; viewAll: string; filterParam?: string }> = {
  "/learning-paths": { heading: "Career paths", viewAll: "View all learning paths" },
  "/courses": { heading: "Courses", viewAll: "Browse course catalog", filterParam: "category" },
};

// Learning paths have no backend yet; courses come from the catalog facade.
const pathItems: MenuItem[] = DEFAULT_LEARNING_PATHS.filter((path) => path.status === "published").map((path) => ({
  href: `/learning-paths/${path.slug}`,
  title: path.title.replace(/ Path$/, ""),
  detail: path.role,
  category: path.category,
}));

const linkClass =
  "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md text-[0.9375rem] font-medium text-foreground hover:text-black";

function MegaMenu({ href, onNavigate }: { href: string; onNavigate: () => void }) {
  const menu = menus[href]!;
  const [category, setCategory] = React.useState<string | null>(null);
  const isCourses = href === "/courses";
  const catalog = useQuery({
    queryKey: ["catalog", "nav-menu"],
    queryFn: () => searchCatalog({ page: 1, pageSize: 50, sort: "popular" }),
    enabled: isCourses,
  });
  const all: MenuItem[] = isCourses
    ? (catalog.data?.hits ?? []).map((course) => ({
        href: `/courses/${course.id}`,
        title: course.title,
        detail: `${course.category} · ${course.level.charAt(0).toUpperCase()}${course.level.slice(1)}`,
        category: course.category,
      }))
    : pathItems;
  const categories = [...new Set(all.map((item) => item.category))];
  const items = all.filter((item) => !category || item.category === category).slice(0, 10);
  const viewAll =
    category && menu.filterParam
      ? `${href}?${menu.filterParam}=${encodeURIComponent(category)}`
      : href;

  return (
    <div
      id="mega-menu"
      className="absolute inset-x-0 top-full grid max-h-[calc(100dvh-72px)] overflow-y-auto grid-cols-[220px_minmax(0,1fr)_240px] gap-6 border-y border-border bg-card px-8 py-6"
    >
      <div className="flex flex-col border-r border-border pr-4">
        {categories.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(category === name ? null : name)}
            className={cn(
              "min-h-11 rounded-md px-3 text-left text-[0.9375rem] hover:bg-muted",
              category === name && "bg-muted font-medium",
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div>
        <p className="px-3 pb-2 pt-1 text-xs font-medium text-muted-foreground">{menu.heading}</p>
        {isCourses && catalog.isPending ? (
          <div role="status" aria-label="Loading courses" className="grid grid-cols-2 gap-4 px-3">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-12" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p role="status" className="px-3 text-[0.9375rem] text-muted-foreground">
            {catalog.isError ? "Courses could not be loaded." : "No courses yet."}
          </p>
        ) : null}
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} onClick={onNavigate} className="block rounded-md px-3 py-2.5 hover:bg-muted">
                <span className="block text-[0.9375rem] font-medium">{item.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{item.detail}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <ZArtwork />
        <Link href={viewAll} onClick={onNavigate} className={cn(linkClass, "mt-2")}>
          {menu.viewAll} →
        </Link>
      </div>
    </div>
  );
}

/** Public navigation keeps the landing page distinct from the learner shell. */
export function MarketingNav() {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [openPanel, setOpenPanel] = React.useState<string | null>(null);
  const headerRef = React.useRef<HTMLElement>(null);
  const pathname = usePathname();
  const { user, isLoading } = useSession();

  // The open panel closes on Escape (focus returns to its trigger) and on an outside click.
  React.useEffect(() => {
    if (!openPanel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      headerRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      setOpenPanel(null);
    };
    const onPointer = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenPanel(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [openPanel]);

  return (
    <header
      ref={headerRef}
      // Tabbing out of the header closes the panel. A null target (a plain click) does not.
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpenPanel(null);
      }}
      className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="grid h-[72px] grid-cols-[auto_1fr_auto] items-center gap-4 px-4 sm:px-8 min-[1100px]:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-2">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 min-[1100px]:hidden"
              aria-label="Open site navigation"
            >
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[calc(100vw-3rem)] max-w-sm p-0">
            <SheetHeader className="px-6 pb-5 pt-6">
              <SheetTitle className="text-left">Menu</SheetTitle>
              <SheetDescription className="sr-only">
                Site navigation
              </SheetDescription>
            </SheetHeader>
            <nav className="flex flex-col gap-1 p-4" aria-label="Mobile navigation">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-muted"
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-3 grid gap-2">
                {isLoading ? (
                  <Skeleton className="h-11 w-full" />
                ) : user ? (
                  <UserMenu />
                ) : (
                  <>
                    <Button variant="outline" asChild>
                      <Link href="/login" onClick={() => setMenuOpen(false)}>
                        Log In
                      </Link>
                    </Button>
                    <Button variant="default" asChild>
                      <Link href="/register" onClick={() => setMenuOpen(false)}>
                        Sign up
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </SheetContent>
        </Sheet>

          <Logo size="lg" eager className="shrink-0" />
        </div>

        <nav className="hidden items-center gap-5 min-[1100px]:flex xl:gap-9" aria-label="Primary navigation">
          {links.map((link) => {
            const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
            const className = cn(linkClass, isActive && "underline decoration-2 underline-offset-8");
            return menus[link.href] ? (
              <button
                key={link.href}
                type="button"
                aria-expanded={openPanel === link.href}
                aria-controls="mega-menu"
                onClick={() => setOpenPanel(openPanel === link.href ? null : link.href)}
                className={className}
              >
                {link.label}
                <ChevronDown
                  aria-hidden="true"
                  className={cn("size-4", openPanel === link.href && "rotate-180")}
                />
              </button>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={className}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="col-start-3 flex items-center justify-self-end gap-5">
          {isLoading ? (
            <Skeleton className="hidden h-10 w-28 rounded-md sm:block" />
          ) : user ? (
            <UserMenu />
          ) : (
            <>
              <Link href="/login" className={cn(linkClass, "hidden sm:inline-flex")}>
                Log In
              </Link>
              <Button size="sm" className="text-[0.9375rem]" asChild>
                <Link href="/register">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>
      {openPanel && (
        <div className="hidden min-[1100px]:block">
          <MegaMenu key={openPanel} href={openPanel} onNavigate={() => setOpenPanel(null)} />
        </div>
      )}
    </header>
  );
}
