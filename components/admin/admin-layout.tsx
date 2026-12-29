"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldX } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/shared/page-container";
import { EmptyState } from "@/components/shared/empty-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

/**
 * F7 admin gate + shell.
 *
 * ROLE CHECK IS FRONTEND-ONLY: it controls the demo UI and is not a security
 * boundary.
 */
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isAdmin, isInstructor } = useSession();
  const pathname = usePathname();
  // Authors can mentor interns and edit learning paths, assessments and practice content, so those pages are open to all staff.
  const allowed = isAdmin || (isInstructor && /^\/admin\/(internships|curriculum|assessments|practice)(\/|$)/.test(pathname));

  if (isLoading) {
    return (
      <PageContainer>
        <SkeletonLines count={2} className="max-w-md" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
          <SkeletonLines count={5} />
          <SkeletonLines count={8} />
        </div>
      </PageContainer>
    );
  }

  if (!user || !allowed) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={ShieldX}
          title="Admins only"
           description="Sign in with an admin account."
          action={
            <Button asChild>
              <Link href={`/login?next=/admin`}>Sign in as admin</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <div className="lg:flex">
      <AdminSidebar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
