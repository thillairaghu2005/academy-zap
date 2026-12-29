"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, BookOpen, Bookmark, FlaskConical, LoaderCircle, UserRound, Sparkles, Trophy, Medal } from "lucide-react";

import type { MyProfile, ProfileInput } from "@/lib/contracts/practice";
import { HANDLE_PATTERN, PHOTO_TYPES } from "@/lib/contracts/practice";
import type { CourseSummary } from "@/lib/contracts/content";
import { getProfile } from "@/lib/fixtures/services/profile";
import { searchCatalog } from "@/lib/fixtures/services/content";
import { getMyProfile, saveMyProfile, setMyPhoto } from "@/lib/fixtures/services/practice";
import { apiErrorMessage } from "@/lib/api/client";
import { AUTH_MODE } from "@/lib/config";
import { REAL_BACKEND } from "@/lib/features";
import { listBookmarkedCourseIds } from "@/lib/fixtures/store/course-notes";
import { listBookmarkedLabIds } from "@/lib/fixtures/store/lab-bookmarks";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageContainer } from "@/components/shared/page-container";
import { SkeletonLines } from "@/components/shared/skeletons";
import { ProfileCompletion } from "@/components/profile/profile-completion";
import { ProfileTranscript } from "@/components/profile/profile-transcript";
import { ProfileBadgesGallery } from "@/components/profile/profile-badges-gallery";
import { ProfileSkillsMatrix } from "@/components/profile/profile-skills-matrix";
import { OrderHistory } from "@/components/commerce/order-history";
import { cn, getInitials } from "@/lib/utils";

export function ProfilePageClient() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [bookmarkIds, setBookmarkIds] = React.useState<string[] | null>(null);
  const [labBookmarkIds, setLabBookmarkIds] = React.useState<string[]>([]);
  const profileQuery = useQuery({
    queryKey: ["my-profile", user?.id ?? "anonymous"],
    queryFn: () => getMyProfile(user!.id),
    enabled: Boolean(user),
    retry: false,
  });
  // Goals, checklist and trophies are browser fixtures: never shown on the real backend.
  const demoQuery = useQuery({
    queryKey: ["profile", user?.id ?? "anonymous"],
    queryFn: () => getProfile(user!.id),
    enabled: Boolean(user) && !REAL_BACKEND,
    retry: false,
  });

  React.useEffect(() => {
    const syncBookmarks = () => setBookmarkIds(listBookmarkedCourseIds());
    const syncLabs = () => setLabBookmarkIds(listBookmarkedLabIds());
    syncBookmarks();
    syncLabs();
    return subscribeDemoStorage(() => { syncBookmarks(); syncLabs(); });
  }, []);

  if (!user) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={UserRound}
          title="Sign in to build your profile"
          description="Your learning goals, skill signals, and completion checklist live here."
          primaryAction={<Button variant="gradient" asChild><Link href="/login">Sign in</Link></Button>}
          secondaryAction={<Button variant="outline" asChild><Link href="/register">Create account</Link></Button>}
        />
      </PageContainer>
    );
  }

  if (profileQuery.isLoading) {
    return <PageContainer><SkeletonLines count={5} className="max-w-2xl" /></PageContainer>;
  }
  if (profileQuery.isError || !profileQuery.data) {
    return <PageContainer><ErrorState title="Profile unavailable" message="Your profile could not be loaded." onRetry={() => profileQuery.refetch()} /></PageContainer>;
  }

  const profile = profileQuery.data;
  const demo = REAL_BACKEND ? undefined : demoQuery.data;
  const savedCourseIds = bookmarkIds ?? demo?.saved_course_ids ?? [];
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["my-profile", user.id] });
    void queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
  };
  return (
    <PageContainer>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1">Profile</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Your goals, skills and progress.</p>
      </div>

      <div className="mt-8 flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Sidebar */}
        <div className="w-full lg:w-[320px] xl:w-[360px] shrink-0 flex flex-col gap-4">
          {/* Profile Card */}
          <Card className="flex flex-col">
            <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:p-6">
              <Avatar className="size-24 border-4 border-background">
                {profile.photo_url ? <AvatarImage src={profile.photo_url} alt="" /> : null}
                <AvatarFallback className="text-xl">{getInitials(profile.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-h2 leading-tight">{profile.name}</h2>
                {profile.headline ? <p className="mt-1 text-sm font-medium">{profile.headline}</p> : null}
                <p className="text-sm text-muted-foreground mt-1">{profile.email}</p>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
                {profile.links.length ? (
                  <ul className="mt-2 flex flex-wrap justify-center gap-x-4">
                    {profile.links.map((link) => (
                      <li key={link.url}>
                        <a href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm underline">{link.label}</a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {profile.public && profile.handle ? (
                  <Link href={`/u/${profile.handle}`} className="inline-flex min-h-11 items-center text-sm font-medium underline">View public profile</Link>
                ) : null}
              </div>
              <div className="w-full mt-2">
                 <EditProfileDialog userId={user.id} profile={profile} onSaved={refresh} />
              </div>
            </CardContent>
          </Card>

          {/* Learning Preferences */}
          {demo ? (
            <div className="flex flex-col pt-4">
              <h3 className="font-semibold mb-3">Learning preferences</h3>
              <div className="grid gap-4 text-sm">
                <Info label="Learning path" value={demo.preferred_learning_path} />
                <Info label="Experience" value={demo.experience_level} />
                <Info label="Weekly goal" value={`${demo.weekly_goal_hours} hours`} />
              </div>
            </div>
          ) : null}

          {/* Skill Tags */}
          <div className="flex flex-col pt-4">
            <h3 className="font-semibold mb-3">{demo ? "Skill tags & Goals" : "Skills"}</h3>
            <div className="flex flex-wrap content-start gap-2">
              {profile.skills.map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
              {demo?.learning_goals.map((goal) => <Badge key={goal} variant="outline">{goal}</Badge>)}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex w-full min-w-0 flex-1 flex-col gap-6">
          {demo ? (
            <>
              <ProfileCompletion checklist={demo.checklist} />
              <GamifiedBadges achievements={demo.achievement_ids} certificates={demo.certificate_ids} />
            </>
          ) : (
            <p className="flex flex-wrap gap-x-5 text-sm">
              <Link href="/certificates" className="inline-flex min-h-11 items-center underline">Certificates</Link>
              <Link href="/saved" className="inline-flex min-h-11 items-center underline">Saved learning</Link>
            </p>
          )}

          {/* History and Saved items */}
          <div className="w-full">
            <ActivityTabs
              savedCourseIds={savedCourseIds}
              labBookmarkIds={labBookmarkIds}
              learnerName={profile.name}
            />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

const TABS = [
  ["credentials", "Digital Badges & Credentials"],
  ["transcript", "Official Transcript"],
  ["matrix", "Skill Competency Matrix"],
  ["saved", "Saved Learning"],
  ["orders", "Order History"],
] as const;

function ActivityTabs({
  savedCourseIds,
  labBookmarkIds,
  learnerName,
}: {
  savedCourseIds: string[];
  labBookmarkIds: string[];
  learnerName: string;
}) {
  const [activeTab, setActiveTab] = React.useState<(typeof TABS)[number][0]>("credentials");
  // The other tabs read browser fixtures.
  const tabs = REAL_BACKEND ? TABS.filter(([tab]) => tab === "credentials" || tab === "matrix") : TABS;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-5 border-b border-border">
        {tabs.map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={cn(
              "min-h-11 border-b-2 text-sm font-medium transition-colors",
              activeTab === tab
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="pt-2">
        {activeTab === "credentials" && <ProfileBadgesGallery />}
        {activeTab === "transcript" && <ProfileTranscript learnerName={learnerName} />}
        {activeTab === "matrix" && <ProfileSkillsMatrix />}
        {activeTab === "saved" && (
          <div className="grid gap-4 xl:grid-cols-2">
            <SavedCourses courseIds={savedCourseIds} />
            <SavedLabs ids={labBookmarkIds} />
          </div>
        )}
        {activeTab === "orders" && (
          <div className="max-w-4xl">
            <OrderHistory />
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 font-medium capitalize">{value}</p></div>;
}

function GamifiedBadges({ achievements, certificates }: { achievements: string[], certificates: string[] }) {
  const hasAchievements = achievements.length > 0;
  const hasCertificates = certificates.length > 0;

  if (!hasAchievements && !hasCertificates) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <EmptyState icon={Award} title="No certificates yet" description="Finish a course to unlock your first completion certificate." primaryAction={<Button size="sm" variant="outline" asChild><Link href="/courses">Find a course</Link></Button>} />
        <EmptyState icon={Trophy} title="No achievements yet" description="Your first verified milestone will appear here after you start climbing." primaryAction={<Button size="sm" variant="outline" asChild><Link href="/rank">View the rank ladder</Link></Button>} />
      </div>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-5 text-foreground" />
          <span>Trophies & Badges</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {certificates.map((cert) => (
            <div key={cert} className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface-2 p-4">
              <Medal className="size-8 text-foreground" />
              <p className="text-center text-xs font-medium capitalize text-foreground">{cert.replace(/-/g, " ")}</p>
            </div>
          ))}
          {achievements.map((ach) => (
            <div key={ach} className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-surface-2 p-4">
              <Trophy className="size-8 text-foreground" />
              <p className="text-center text-xs font-medium capitalize text-foreground">{ach.replace(/-/g, " ")}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SavedLabs({ ids }: { ids: string[] }) {
  return <Card><CardHeader><CardTitle>Bookmarked labs</CardTitle></CardHeader><CardContent>{ids.length === 0 ? <EmptyState icon={FlaskConical} title="No bookmarked labs" description="Bookmark hands-on labs to keep your next practice session close." primaryAction={<Button size="sm" variant="outline" asChild><Link href="/labs">Explore labs</Link></Button>} className="border-0 bg-transparent px-0 py-8" /> : <div className="flex flex-wrap gap-2">{ids.map((id) => <Link key={id} href={`/labs/${id}`} className="inline-flex min-h-11 items-center rounded-md border border-border-strong px-4 text-sm font-medium text-foreground hover:bg-accent">{id}</Link>)}</div>}</CardContent></Card>;
}

function SavedCourses({ courseIds }: { courseIds: string[] }) {
  const coursesQuery = useQuery({
    queryKey: ["saved-courses", courseIds],
    queryFn: () => searchCatalog({ page: 1, pageSize: 100, sort: "popular" }),
    enabled: courseIds.length > 0,
  });

   const courseIdSet = new Set(courseIds);
   const courses = coursesQuery.data?.hits.filter((course) => courseIdSet.has(course.id)) ?? [];

  return (
    <Card>
      <CardHeader><CardTitle>Saved courses</CardTitle></CardHeader>
      <CardContent>
        {courseIds.length === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="No saved courses"
            description="Save a course when you find a path worth returning to."
            primaryAction={<Button size="sm" asChild><Link href="/courses"><BookOpen /> Browse courses</Link></Button>}
            className="border-0 bg-transparent px-0 py-8"
          />
        ) : coursesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Loading saved courses...
          </div>
        ) : coursesQuery.isError ? (
          <p className="py-4 text-sm text-muted-foreground">Saved courses are temporarily unavailable.</p>
        ) : courses.length > 0 ? (
          <div className="grid gap-3">
            {courses.map((course) => <SavedCourseRow key={course.id} course={course} />)}
          </div>
        ) : (
          <p className="py-4 text-sm text-muted-foreground">These saved courses are no longer available.</p>
        )}
      </CardContent>
    </Card>
  );
}

function SavedCourseRow({ course }: { course: CourseSummary }) {
  return (
    <Link
      href={`/courses/${course.id}`}
      className="rounded-xl border border-border bg-surface-2 p-4 transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display font-semibold leading-tight">{course.title}</p>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{course.subtitle}</p>
        </div>
        <Badge variant="outline" className="shrink-0">{course.level}</Badge>
      </div>
    </Link>
  );
}

function splitFormList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

/** One web address per line; the host is the label. Returns null on a bad address. */
function parseLinks(value: string): ProfileInput["links"] | null {
  const links: ProfileInput["links"] = [];
  for (const line of value.split("\n").map((l) => l.trim()).filter(Boolean)) {
    try {
      const url = new URL(line);
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      links.push({ label: url.hostname.replace(/^www\./, "").slice(0, 60), url: line });
    } catch {
      return null;
    }
  }
  return links.length > 5 ? null : links;
}

function profileToFormState(profile: MyProfile) {
  return {
    name: profile.name,
    headline: profile.headline,
    bio: profile.bio,
    links: profile.links.map((link) => link.url).join("\n"),
    skills: profile.skills.join(", "),
    public: profile.public,
    handle: profile.handle ?? "",
    public_name: profile.public_name,
  };
}

function EditProfileDialog({
  userId,
  profile,
  onSaved,
}: {
  userId: string;
  profile: MyProfile;
  onSaved: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState(() => profileToFormState(profile));

  const updateField = <K extends keyof typeof form>(field: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const run = async (action: () => Promise<void>, message: string, close = false) => {
    setSaving(true);
    try {
      await action();
      onSaved();
      if (close) setOpen(false);
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : apiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const links = parseLinks(form.links);
    if (!links) {
      toast.error("Links: up to 5 web addresses, one per line, starting with https://.");
      return;
    }
    void run(
      () =>
        saveMyProfile(userId, {
          ...form,
          links,
          skills: splitFormList(form.skills),
          handle: form.handle || null,
        }),
      "Profile updated.",
      true,
    );
  };

  return (
    <>
      <Button
        variant="outline"
        className="w-full font-medium"
        onClick={() => {
          setForm(profileToFormState(profile));
          setOpen(true);
        }}
      >
        Edit profile
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
            <DialogDescription>Only you see this unless you turn on the public profile.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="grid gap-4">
            {AUTH_MODE === "backend" ? (
              <div className="grid gap-2">
                <Label htmlFor="profile-photo">Photo (JPEG, PNG or WebP, up to 2 MB)</Label>
                <Input
                  id="profile-photo"
                  type="file"
                  accept={PHOTO_TYPES.join(",")}
                  disabled={saving}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void run(() => setMyPhoto(file), "Photo updated.");
                  }}
                />
                {profile.photo_url ? (
                  <Button type="button" variant="outline" className="justify-self-start" disabled={saving} onClick={() => void run(() => setMyPhoto(null), "Photo removed.")}>Remove photo</Button>
                ) : null}
              </div>
            ) : null}
            <div className="grid gap-2">
              <Label htmlFor="profile-name">Name</Label>
              <Input id="profile-name" required maxLength={120} value={form.name} onChange={(event) => updateField("name", event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="profile-headline">Headline</Label>
              <Input id="profile-headline" maxLength={200} value={form.headline} onChange={(event) => updateField("headline", event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="profile-bio">Bio</Label>
              <Textarea id="profile-bio" maxLength={2000} value={form.bio} onChange={(event) => updateField("bio", event.target.value)} rows={4} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="profile-links">Links (one per line)</Label>
              <Textarea id="profile-links" value={form.links} onChange={(event) => updateField("links", event.target.value)} rows={3} placeholder="https://github.com/you" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="profile-skills">Skills</Label>
              <Input id="profile-skills" value={form.skills} onChange={(event) => updateField("skills", event.target.value)} placeholder="Python, Linux, TypeScript" />
              <p className="text-xs text-muted-foreground">Separate skills with commas.</p>
            </div>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-4" checked={form.public} onChange={(event) => updateField("public", event.target.checked)} />
              Public profile: anyone with the link sees your public name, credentials and solved problems.
            </label>
            {form.public ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="profile-handle">Handle (/u/…)</Label>
                  <Input id="profile-handle" required pattern={HANDLE_PATTERN} title="3 to 30 lowercase letters, numbers or hyphens" value={form.handle} onChange={(event) => updateField("handle", event.target.value.toLowerCase())} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="profile-public-name">Public name</Label>
                  <Input id="profile-public-name" required maxLength={120} value={form.public_name} onChange={(event) => updateField("public_name", event.target.value)} />
                </div>
              </div>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
