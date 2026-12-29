"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import type { Account } from "@/lib/contracts/account";
import type { SessionUser } from "@/lib/contracts/session";
import { getAccount } from "@/lib/fixtures/services/account";
import { useSession } from "@/components/providers/session-provider";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { cn } from "@/lib/utils";
import { errorText } from "./error-text";

const TABS = [
  { href: "/settings", label: "Account" },
  { href: "/settings/learning", label: "Learning" },
  { href: "/settings/privacy", label: "Privacy & data" },
];

/** Shared frame of the settings pages: tabs, then the content once the account has loaded. */
export function SettingsShell({
  children,
}: {
  children: (account: Account, user: SessionUser) => React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useSession();
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => getAccount(user!),
    enabled: Boolean(user),
  });

  return (
    <PageContainer narrow>
      <h1 className="font-display text-h1">Settings</h1>
      <nav aria-label="Settings" className="mt-4 flex flex-wrap gap-1 border-b">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={pathname === tab.href ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-small font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              pathname === tab.href && "border-primary text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div className="mt-6 flex flex-col gap-6">
        {account.isError ? (
          <ErrorState message={errorText(account.error)} onRetry={() => void account.refetch()} />
        ) : account.data && user ? (
          children(account.data, user)
        ) : (
          <p role="status" className="text-small text-muted-foreground">
            Loading…
          </p>
        )}
      </div>
    </PageContainer>
  );
}
