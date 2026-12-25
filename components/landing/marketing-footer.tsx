import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Logo } from "@/components/layout/logo";
import { CookieSettingsButton } from "@/components/shared/cookie-settings-button";

const columns = [
  {
    title: "Learning",
    links: [
      ["Learning paths", "/learning-paths"],
      ["Course catalog", "/courses"],
      ["Code Judge", "/judge"],
      ["Virtual labs", "/labs"],
    ],
  },
  {
    title: "Proof & Verification",
    links: [
      ["Skill assessments", "/assessments"],
      ["Rank & progression", "/rank"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Account & Support",
    links: [
      ["Sign in", "/login"],
      ["Create account", "/register"],
      ["Support center", "/support"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy Policy", "/legal/privacy"],
      ["Terms of Service", "/legal/terms"],
    ],
  },
] as const;

/** Set NEXT_PUBLIC_CONTACT_EMAIL to publish a real support address here. */
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

/** Marketing footer intentionally uses only routes and support surfaces present in the app. */
export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.3fr_2fr] lg:px-8 lg:py-16">
        <div>
          <Logo size="sm" />
          <p className="mt-5 max-w-xs text-sm leading-6 text-muted-foreground">
            Learn the technology. Build the capability. Prove the skill.
          </p>
          {CONTACT_EMAIL ? (
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-5 inline-flex w-fit items-center gap-1 text-sm font-medium text-foreground outline-none underline hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {CONTACT_EMAIL}
            </a>
          ) : null}
          <p className="mt-8 text-xs text-muted-foreground">© 2026 Zapsters Academy</p>
        </div>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-small font-semibold">{column.title}</h2>
              <ul className="mt-2">
                {column.links.map(([label, href]) => (
                  <li key={href}>
                    <Link
                      href={href}
                       className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>Learn. Build. Prove.</span>
          <CookieSettingsButton className="inline-flex items-center gap-1.5 rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" />
          <Link href="/courses" className="inline-flex items-center gap-1 font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Open the catalog <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
