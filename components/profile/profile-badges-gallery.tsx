"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, Calendar, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { formatLongEnglishDate } from "@/lib/format";
import { getBadges } from "@/lib/fixtures/services/gamification";
import { listEarnedCertificates } from "@/lib/data/learning-paths";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { DigitalBadgeMedallion } from "@/components/courses/digital-badge-medallion";

export function ProfileBadgesGallery() {
  const { user } = useSession();
  const userId = user?.id ?? "";
  const [storageTick, setStorageTick] = React.useState(0);

  React.useEffect(() => {
    return subscribeDemoStorage(() => setStorageTick((t) => t + 1));
  }, []);

  const badgesQuery = useQuery({
    queryKey: ["badges", userId],
    queryFn: () => getBadges(userId),
    enabled: Boolean(userId),
    retry: false,
  });

  const certificates = React.useMemo(() => {
    void storageTick;
    return listEarnedCertificates(userId);
  }, [storageTick, userId]);

  const badges = badgesQuery.data ?? [];
  const totalCount = badges.length + certificates.length;

  const handleCopyVerification = (url: string) => {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${url}` : url;
    void navigator.clipboard.writeText(fullUrl);
    toast.success("Verification link copied to clipboard.");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            Earned credentials: <strong className="text-foreground">{totalCount}</strong>
          </span>
          <h3 className="font-display text-base font-semibold text-foreground">
            Verified Credentials &amp; Certificates
          </h3>
          <p className="text-xs text-muted-foreground">
            Credentials are issued only when actual course, lab, or assessment completion requirements are verified.
          </p>
        </div>
      </div>

      {totalCount === 0 ? (
        <EmptyState
          icon={Award}
          title="No credentials earned yet"
          description="Complete a course and pass its final assessment or verify lab milestones to earn your first credential."
          primaryAction={
            <Button size="sm" asChild>
              <Link href="/courses">Explore courses</Link>
            </Button>
          }
          secondaryAction={
            <Button variant="outline" size="sm" asChild>
              <Link href="/learning-paths">View learning paths</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {certificates.map((cert) => (
            <Card
              key={cert.credentialId}
              className="flex flex-col justify-between overflow-hidden border border-border bg-card"
            >
              <div>
                <div className="relative flex h-36 items-center justify-center bg-surface-2">
                  <DigitalBadgeMedallion
                    category={cert.category.split(" ")[0] ?? "Course"}
                    level="Completed"
                    credentialId={cert.credentialId}
                    className="h-32 w-28"
                  />
                  <Badge
                    variant="outline"
                    className="absolute bottom-2.5 right-3 border-border bg-card text-[10px] text-foreground"
                  >
                    Certificate
                  </Badge>
                </div>

                <div className="space-y-2 p-5 pb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {cert.category}
                  </span>
                  <h4 className="font-display text-base font-semibold leading-snug text-foreground">
                    {cert.courseTitle}
                  </h4>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3" />
                    Issued {formatLongEnglishDate(cert.completedAt)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-5 pt-0">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="truncate">{cert.credentialId}</span>
                  <span>{cert.ceus} CEU</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" asChild>
                    <Link href={cert.verificationUrl}>
                      <ExternalLink className="size-3" />
                      Verify
                    </Link>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopyVerification(cert.verificationUrl)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Copy className="size-3" />
                    Copy link
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {badges.map((badge) => (
            <Card
              key={badge.badge_id}
              className="flex flex-col justify-between overflow-hidden border border-border bg-card"
            >
              <div>
                <div className="relative flex h-36 items-center justify-center bg-surface-2">
                  <DigitalBadgeMedallion
                    category={badge.category.split(" ")[0] ?? "Skill"}
                    level={badge.status}
                    credentialId={badge.badge_id}
                    className="h-32 w-28"
                  />
                  <Badge
                    variant="outline"
                    className="absolute bottom-2.5 right-3 border-border bg-card text-[10px] capitalize text-foreground"
                  >
                    {badge.status}
                  </Badge>
                </div>

                <div className="space-y-2 p-5 pb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {badge.category}
                  </span>
                  <h4 className="font-display text-base font-semibold leading-snug text-foreground">
                    {badge.name}
                  </h4>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="size-3" />
                    Issued {formatLongEnglishDate(badge.earned_at)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-5 pt-0">
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {badge.description}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" asChild>
                    <Link href={badge.verify_url}>
                      <ExternalLink className="size-3" />
                      Verify
                    </Link>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCopyVerification(badge.verify_url)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Copy className="size-3" />
                    Copy link
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
