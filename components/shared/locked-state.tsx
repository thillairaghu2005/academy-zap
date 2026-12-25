import Link from "next/link";
import { Lock } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

/** The API answers 403 when the signed-in user has not paid for the content. */
export const isUnpaid = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 403;

export function LockedState() {
  return (
    <EmptyState
      icon={Lock}
      title="This content is locked"
      description="It needs a purchase on your account. See the plans to unlock it."
      action={
        <Button asChild>
          <Link href="/pricing">View pricing</Link>
        </Button>
      }
    />
  );
}
