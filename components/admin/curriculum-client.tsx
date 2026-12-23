"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Award, ExternalLink, GitBranch, Layers, Megaphone, Plus, Trash2 } from "lucide-react";

import type {
  LearningPath,
  PathDifficulty,
  PlatformAnnouncement,
  TechnologyCategory,
} from "@/lib/contracts/learning-path";
import {
  listAnnouncements,
  listCategories,
  listEarnedCertificates,
  listLearningPaths,
  saveAnnouncements,
  saveCategories,
  saveLearningPaths,
} from "@/lib/data/learning-paths";
import { subscribeDemoStorage } from "@/lib/fixtures/store/storage";
import { useSession } from "@/components/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageContainer } from "@/components/shared/page-container";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { formatLongEnglishDate } from "@/lib/format";

export function AdminCurriculumClient() {
  const { user, isAdmin } = useSession();
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    return subscribeDemoStorage(() => setTick((t) => t + 1));
  }, []);

  const categories = React.useMemo(() => {
    void tick;
    return listCategories();
  }, [tick]);

  const paths = React.useMemo(() => {
    void tick;
    return listLearningPaths(true);
  }, [tick]);

  const announcements = React.useMemo(() => {
    void tick;
    return listAnnouncements(true);
  }, [tick]);

  const certificates = React.useMemo(() => {
    void tick;
    return listEarnedCertificates();
  }, [tick]);

  /* Category creation form */
  const [catName, setCatName] = React.useState("");
  const [catDesc, setCatDesc] = React.useState("");
  const [deletingCategory, setDeletingCategory] = React.useState<TechnologyCategory | null>(null);

  /* Path creation form */
  const [pathTitle, setPathTitle] = React.useState("");
  const [pathRole, setPathRole] = React.useState("");
  const [pathCategory, setPathCategory] = React.useState("Cybersecurity");
  const [pathDifficulty, setPathDifficulty] = React.useState<PathDifficulty>("Associate");
  const [pathSummary, setPathSummary] = React.useState("");
  const [deletingPath, setDeletingPath] = React.useState<LearningPath | null>(null);

  /* Announcement creation form */
  const [annTitle, setAnnTitle] = React.useState("");
  const [annBody, setAnnBody] = React.useState("");
  const [annAudience, setAnnAudience] = React.useState<PlatformAnnouncement["audience"]>("all");
  const [deletingAnnouncement, setDeletingAnnouncement] = React.useState<PlatformAnnouncement | null>(null);

  if (!isAdmin) {
    return (
      <PageContainer narrow>
        <EmptyState
          icon={Layers}
          title="Administrator access required"
          description="Only administrators can manage platform categories, learning paths, and announcements."
        />
      </PageContainer>
    );
  }

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = catName.trim();
    if (name.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      toast.error("A category with that name already exists.");
      return;
    }
    const next: TechnologyCategory = {
      id: `cat-${Date.now()}`,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      description: catDesc.trim() || `${name} engineering courses and labs.`,
      displayOrder: categories.length + 1,
      active: true,
    };
    saveCategories([...categories, next]);
    setCatName("");
    setCatDesc("");
    toast.success(`Category "${name}" added.`);
  };

  const toggleCategoryActive = (id: string) => {
    saveCategories(
      categories.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    );
    toast.success("Category visibility updated.");
  };

  const handleAddPath = (e: React.FormEvent) => {
    e.preventDefault();
    if (pathTitle.trim().length < 4 || pathRole.trim().length < 2) {
      toast.error("Enter a valid pathway title and target role.");
      return;
    }
    const slug = pathTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const newPath: LearningPath = {
      id: `path-${Date.now()}`,
      slug,
      role: pathRole.trim(),
      title: pathTitle.trim(),
      summary: pathSummary.trim() || `Structured pathway for ${pathRole.trim()}.`,
      description:
        pathSummary.trim() ||
        `End-to-end training pathway preparing learners for ${pathRole.trim()} responsibilities.`,
      category: pathCategory,
      difficulty: pathDifficulty,
      targetAudience: [`Aspiring ${pathRole.trim()} practitioners`],
      prerequisites: ["Foundational programming and terminal comfort"],
      skills: [pathCategory, pathRole.trim()],
      stages: [],
      completionRequirements: ["Complete all assigned modules and final assessment"],
      capstoneProject: {
        title: `${pathTitle.trim()} Capstone`,
        description: "Practical end-to-end system verification project.",
        deliverable: "Verified Lab & Assessment Submission",
      },
      estimatedHours: 20,
      ceus: 2.0,
      xpReward: 5000,
      credentialTitle: `Zapsters ${pathRole.trim()}`,
      status: "draft",
    };
    saveLearningPaths([...paths, newPath]);
    setPathTitle("");
    setPathRole("");
    setPathSummary("");
    toast.success(`Learning path "${newPath.title}" created as draft.`);
  };

  const togglePathStatus = (id: string) => {
    saveLearningPaths(
      paths.map((p) =>
        p.id === id ? { ...p, status: p.status === "published" ? "draft" : "published" } : p,
      ),
    );
    toast.success("Learning path status updated.");
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annBody.trim().length < 5) {
      toast.error("Announcement title and message are required.");
      return;
    }
    const created: PlatformAnnouncement = {
      id: `ann-${Date.now()}`,
      title: annTitle.trim(),
      body: annBody.trim(),
      audience: annAudience,
      publishedAt: new Date().toISOString(),
      authorName: user?.display_name ?? "Admin",
      active: true,
    };
    saveAnnouncements([created, ...announcements]);
    setAnnTitle("");
    setAnnBody("");
    toast.success("Announcement published.");
  };

  return (
    <PageContainer>
      <div>
        <h1 className="font-display text-h1">Paths, Categories &amp; Operations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage technology domains, structured learning paths, learner announcements, and issued certificates.
        </p>
      </div>

      <Tabs defaultValue="categories" className="mt-6 space-y-6">
        <TabsList className="border border-border bg-surface-1 p-1">
          <TabsTrigger value="categories" className="gap-1.5 text-xs">
            <Layers className="size-3.5" /> Categories ({categories.length})
          </TabsTrigger>
          <TabsTrigger value="paths" className="gap-1.5 text-xs">
            <GitBranch className="size-3.5" /> Learning Paths ({paths.length})
          </TabsTrigger>
          <TabsTrigger value="announcements" className="gap-1.5 text-xs">
            <Megaphone className="size-3.5" /> Announcements ({announcements.length})
          </TabsTrigger>
          <TabsTrigger value="certificates" className="gap-1.5 text-xs">
            <Award className="size-3.5" /> Certificates ({certificates.length})
          </TabsTrigger>
        </TabsList>

        {/* Categories Tab */}
        <TabsContent value="categories" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add technology domain</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddCategory} className="grid gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="cat-name">Category name</Label>
                  <Input
                    id="cat-name"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g., Quantum Computing"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-desc">Description</Label>
                  <Input
                    id="cat-desc"
                    value={catDesc}
                    onChange={(e) => setCatDesc(e.target.value)}
                    placeholder="Short domain summary"
                  />
                </div>
                <Button type="submit" className="gap-1.5">
                  <Plus className="size-4" /> Add Category
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {categories.map((cat) => (
              <Card key={cat.id} className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-semibold">{cat.name}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {cat.active ? "Active" : "Hidden"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{cat.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => toggleCategoryActive(cat.id)}
                  >
                    {cat.active ? "Hide" : "Activate"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    aria-label={`Delete ${cat.name}`}
                    onClick={() => setDeletingCategory(cat)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Learning Paths Tab */}
        <TabsContent value="paths" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create learning path</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddPath} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="path-title">Path title</Label>
                  <Input
                    id="path-title"
                    value={pathTitle}
                    onChange={(e) => setPathTitle(e.target.value)}
                    placeholder="e.g., Platform Security Path"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="path-role">Target role</Label>
                  <Input
                    id="path-role"
                    value={pathRole}
                    onChange={(e) => setPathRole(e.target.value)}
                    placeholder="e.g., Platform Security Engineer"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="path-cat">Domain</Label>
                  <select
                    id="path-cat"
                    value={pathCategory}
                    onChange={(e) => setPathCategory(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="path-diff">Difficulty</Label>
                  <select
                    id="path-diff"
                    value={pathDifficulty}
                    onChange={(e) => setPathDifficulty(e.target.value as PathDifficulty)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="Foundational">Foundational</option>
                    <option value="Associate">Associate</option>
                    <option value="Professional">Professional</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="path-summary">Summary</Label>
                  <Textarea
                    id="path-summary"
                    rows={2}
                    value={pathSummary}
                    onChange={(e) => setPathSummary(e.target.value)}
                    placeholder="Outcome-focused overview of this pathway"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" className="gap-1.5">
                    <Plus className="size-4" /> Create Draft Path
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3">
            {paths.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-sm font-semibold">{p.title}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {p.status}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {p.category}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.role} · {p.estimatedHours}h · {p.stages.length} stages
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                    <Link href={`/learning-paths/${p.id}`}>
                      <ExternalLink className="size-3.5" /> View
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => togglePathStatus(p.id)}
                  >
                    {p.status === "published" ? "Unpublish" : "Publish"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    aria-label={`Delete ${p.title}`}
                    onClick={() => setDeletingPath(p)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Announcements Tab */}
        <TabsContent value="announcements" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publish announcement</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddAnnouncement} className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                  <div className="space-y-1.5">
                    <Label htmlFor="ann-title">Title</Label>
                    <Input
                      id="ann-title"
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="New curriculum or platform update"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ann-aud">Audience</Label>
                    <select
                      id="ann-aud"
                      value={annAudience}
                      onChange={(e) =>
                        setAnnAudience(e.target.value as PlatformAnnouncement["audience"])
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="all">All users</option>
                      <option value="learners">Learners</option>
                      <option value="instructors">Instructors</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ann-body">Message</Label>
                  <Textarea
                    id="ann-body"
                    rows={2}
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Announcement details shown on dashboards"
                  />
                </div>
                <Button type="submit" className="w-fit gap-1.5">
                  <Plus className="size-4" /> Publish Announcement
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {announcements.map((ann) => (
              <Card key={ann.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-semibold">{ann.title}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {ann.audience}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {ann.active ? "Active" : "Archived"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{ann.body}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => {
                      saveAnnouncements(
                        announcements.map((a) =>
                          a.id === ann.id ? { ...a, active: !a.active } : a,
                        ),
                      );
                      toast.success("Announcement updated.");
                    }}
                  >
                    {ann.active ? "Archive" : "Activate"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    aria-label={`Delete ${ann.title}`}
                    onClick={() => setDeletingAnnouncement(ann)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Certificates Tab */}
        <TabsContent value="certificates" className="space-y-4">
          {certificates.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No course certificates issued yet"
              description="Certificates appear here once learners complete 100% of a course and pass its final assessment."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Learner</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Credential ID</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-4 py-3">Verify</th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((cert) => (
                    <tr key={cert.credentialId} className="hover:bg-surface-1">
                      <td className="px-4 py-3 font-medium text-foreground">{cert.learnerName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{cert.courseTitle}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{cert.credentialId}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatLongEnglishDate(cert.completedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Link href={cert.verificationUrl} className="font-medium text-foreground hover:underline">
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={deletingCategory !== null}
        onOpenChange={(open) => !open && setDeletingCategory(null)}
        title="Delete category?"
        description={
          deletingCategory
            ? `Remove "${deletingCategory.name}" from the technology categories list?`
            : undefined
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deletingCategory) return;
          saveCategories(categories.filter((c) => c.id !== deletingCategory.id));
          toast.success("Category removed.");
          setDeletingCategory(null);
        }}
      />

      <ConfirmDialog
        open={deletingPath !== null}
        onOpenChange={(open) => !open && setDeletingPath(null)}
        title="Delete learning path?"
        description={
          deletingPath
            ? `Remove "${deletingPath.title}"? Existing course enrollments are unaffected.`
            : undefined
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deletingPath) return;
          saveLearningPaths(paths.filter((p) => p.id !== deletingPath.id));
          toast.success("Learning path deleted.");
          setDeletingPath(null);
        }}
      />

      <ConfirmDialog
        open={deletingAnnouncement !== null}
        onOpenChange={(open) => !open && setDeletingAnnouncement(null)}
        title="Delete announcement?"
        description="This announcement will be permanently removed."
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deletingAnnouncement) return;
          saveAnnouncements(announcements.filter((a) => a.id !== deletingAnnouncement.id));
          toast.success("Announcement deleted.");
          setDeletingAnnouncement(null);
        }}
      />
    </PageContainer>
  );
}
