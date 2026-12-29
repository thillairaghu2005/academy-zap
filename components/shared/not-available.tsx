import Link from "next/link";
import { Hourglass } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageContainer } from "@/components/shared/page-container";
import { Button } from "@/components/ui/button";

export function NotAvailable() {
  return (
    <PageContainer narrow>
      <EmptyState
        icon={Hourglass}
        title="Not available yet"
        description="This part of Zapsters is still being built."
        action={
          <Button asChild>
            <Link href="/dashboard">Go to your dashboard</Link>
          </Button>
        }
      />
    </PageContainer>
  );
}
