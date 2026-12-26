"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react";

import { useSession } from "@/components/providers/session-provider";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import { listCertificates } from "@/lib/fixtures/services/content";
import { formatLongEnglishDate } from "@/lib/format";

/** Signed-out visitors never get here: AuthGuard sends them to sign in. */
export function CertificatesClient() {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const query = useQuery({
    queryKey: ["certificates", userId],
    queryFn: () => listCertificates(userId),
    enabled: Boolean(userId),
  });

  return (
    <PageContainer narrow>
      <h1 className="font-display text-h1 text-foreground">Certificates</h1>
      <p className="mb-8 mt-2 text-muted-foreground">Earned by finishing a course or an internship.</p>

      {query.isPending ? (
        <div role="status" aria-label="Loading certificates">
          <SkeletonLines count={4} />
        </div>
      ) : query.isError ? (
        <ErrorState message={apiErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No certificates yet"
          description="Finish an internship, or a course that includes a certificate, and it appears here."
          action={
            <Button asChild>
              <Link href="/courses">Browse courses</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {query.data.map((certificate) => (
            <li key={certificate.credential_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <h2 className="break-words font-medium text-foreground">{certificate.course_title}</h2>
                <p className="text-sm text-muted-foreground">
                  Issued {formatLongEnglishDate(certificate.issued_at)}
                  {certificate.status === "flagged" && " · Under review"}
                  {certificate.status === "revoked" && " · Revoked"}
                </p>
              </div>
              {/* Demo course ids have no signed credential, so there is nothing to verify. */}
              {(AUTH_MODE === "backend" || certificate.course_id === null) && (
                <Button variant="outline" asChild>
                  <Link
                    href={`/rank/verify/${encodeURIComponent(certificate.credential_id)}`}
                    aria-label={`Verify certificate for ${certificate.course_title}`}
                  >
                    Verify
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
