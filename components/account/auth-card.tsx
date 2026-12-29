import * as React from "react";
import Link from "next/link";

import { authLinkClass } from "@/components/auth/auth-backdrop";
import { Logo } from "@/components/layout/logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="w-full">
      <CardHeader className="items-center gap-2 pt-8 text-center sm:px-8">
        <Logo size="lg" />
        <CardTitle as="h1" className="mt-2 text-2xl">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="sm:px-8 sm:pb-6">
        {children}
        <p className="mt-3 text-center text-sm">
          <Link href="/login" className={authLinkClass}>
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
