"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

import { AppRouteLoading } from "@/components/shared/route-loading";
import { useSession } from "@/components/providers/session-provider";

export function isPublicRoute(pathname: string): boolean {
  if (pathname === "/" || pathname === "/offline") return true;
  // Catalog lists are public; course, lab and learning-path detail need an account.
  if (pathname === "/courses" || pathname === "/labs" || pathname === "/learning-paths") return true;
  // Mentor directory and individual mentor profiles are fully public.
  if (pathname === "/mentors") return true;
  if (/^\/mentors\/[^/]+$/.test(pathname)) return true;
  // Public credential verification — anyone with the link can verify a certificate.
  if (/^\/rank\/verify\/.+$/.test(pathname)) return true;
  // Open internships are public; applying asks you to sign in.
  if (pathname === "/internships" || /^\/internships\/(?!applications$)[^/]+$/.test(pathname)) return true;
  // Dedicated FAQ page lives in (marketing) but guard defensively here too.
  if (pathname === "/faq") return true;
  return false;
}


export function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, isLoading } = useSession();
  const publicRoute = isPublicRoute(pathname);

  React.useEffect(() => {
    if (publicRoute || isLoading || session.status === "authenticated") return;

    const next = `${pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [isLoading, pathname, publicRoute, router, session.status]);

  if (publicRoute) return <>{children}</>;
  if (isLoading || session.status !== "authenticated") return <AppRouteLoading />;
  return <>{children}</>;
}
