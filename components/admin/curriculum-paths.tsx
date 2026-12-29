"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";

import { apiErrorMessage } from "@/lib/api/client";
import type { CoursePath, PathDifficulty, PathInput } from "@/lib/contracts/learning-path";
import { listCategories } from "@/lib/data/learning-paths";
import {
  deletePath,
  listAdminPaths,
  savePath,
  setPathPublished,
} from "@/lib/fixtures/services/paths";
import { listStudioCourses } from "@/lib/fixtures/services/studio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErrorState } from "@/components/shared/error-state";
import { SkeletonLines } from "@/components/shared/skeletons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

const EMPTY: PathInput = {
  title: "",
  role: "",
  summary: "",
  description: "",
  category: "",
  difficulty: "Associate",
  credential_title: "",
  skills: [],
  course_ids: [],
};
const SELECT = "h-11 w-full rounded-md border border-input bg-card px-3 text-sm";

export function CurriculumPaths() {
  const queryClient = useQueryClient();
  const paths = useQuery({ queryKey: ["admin-paths"], queryFn: listAdminPaths });
  const courses = useQuery({ queryKey: ["studio-courses"], queryFn: listStudioCourses });
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState<PathInput>(EMPTY);
  const [skills, setSkills] = React.useState("");
  const [deleting, setDeleting] = React.useState<CoursePath | null>(null);

  const set = <K extends keyof PathInput>(key: K, value: PathInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const reset = () => {
    setEditingId(null);
    setForm(EMPTY);
    setSkills("");
  };
  const done = (message: string) => {
    toast.success(message);
    void queryClient.invalidateQueries({ queryKey: ["admin-paths"] });
    void queryClient.invalidateQueries({ queryKey: ["paths"] });
    void queryClient.invalidateQueries({ queryKey: ["path"] });
  };
  const onError = (error: Error) => toast.error(apiErrorMessage(error));

  const save = useMutation({
    mutationFn: () =>
      savePath(editingId, {
        ...form,
        skills: skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      done(editingId ? "Learning path saved." : "Draft path created.");
      reset();
    },
    onError,
  });
  const publish = useMutation({
    mutationFn: (path: CoursePath) => setPathPublished(path.id, path.status !== "published"),
    onSuccess: (path) => done(path.status === "published" ? "Path published." : "Path unpublished."),
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deletePath(id),
    onSuccess: (_, id) => {
      done("Learning path deleted.");
      setDeleting(null);
      if (id === editingId) reset();
    },
    onError,
  });

  const edit = (path: CoursePath) => {
    setEditingId(path.id);
    setForm({
      title: path.title,
      role: path.role,
      summary: path.summary,
      description: path.description,
      category: path.category,
      difficulty: path.difficulty,
      credential_title: path.credential_title,
      skills: path.skills,
      course_ids: path.courses.map((c) => c.id),
    });
    setSkills(path.skills.join(", "));
    document.getElementById("path-title")?.focus();
  };

  const move = (index: number, by: -1 | 1) => {
    const ids = [...form.course_ids];
    [ids[index], ids[index + by]] = [ids[index + by]!, ids[index]!];
    set("course_ids", ids);
  };
  const byId = new Map((courses.data ?? []).map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-body font-semibold">
            {editingId ? "Edit learning path" : "Create learning path"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="path-title">Path title</Label>
              <Input
                id="path-title"
                required
                minLength={4}
                maxLength={200}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="path-role">Target role</Label>
              <Input
                id="path-role"
                required
                minLength={2}
                maxLength={120}
                value={form.role}
                onChange={(e) => set("role", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="path-category">Domain</Label>
              <Input
                id="path-category"
                required
                maxLength={80}
                list="path-categories"
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
              />
              <datalist id="path-categories">
                {listCategories().map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="path-difficulty">Difficulty</Label>
              <select
                id="path-difficulty"
                value={form.difficulty}
                onChange={(e) => set("difficulty", e.target.value as PathDifficulty)}
                className={SELECT}
              >
                <option value="Foundational">Foundational</option>
                <option value="Associate">Associate</option>
                <option value="Professional">Professional</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="path-skills">Skills (comma separated)</Label>
              <Input id="path-skills" value={skills} onChange={(e) => setSkills(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="path-credential">Credential earned</Label>
              <Input
                id="path-credential"
                maxLength={200}
                value={form.credential_title}
                onChange={(e) => set("credential_title", e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="path-summary">Summary</Label>
              <Textarea
                id="path-summary"
                rows={2}
                maxLength={500}
                value={form.summary}
                onChange={(e) => set("summary", e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="path-description">Description</Label>
              <Textarea
                id="path-description"
                rows={4}
                maxLength={10_000}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="path-course">Courses, in order</Label>
              <select
                id="path-course"
                value=""
                onChange={(e) => set("course_ids", [...form.course_ids, e.target.value])}
                className={SELECT}
              >
                <option value="" disabled>
                  {courses.isError ? "Courses could not be loaded" : "Add a course…"}
                </option>
                {(courses.data ?? [])
                  .filter((c) => !form.course_ids.includes(c.id))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                      {c.status === "published" ? "" : " (not published)"}
                    </option>
                  ))}
              </select>
              <ol className="space-y-2">
                {form.course_ids.map((id, index) => {
                  const title = byId.get(id)?.title ?? id;
                  return (
                    <li
                      key={id}
                      className="flex items-center gap-1 rounded-md border border-border py-1 pl-3 pr-1"
                    >
                      <span className="min-w-0 flex-1 text-sm">
                        {index + 1}. {title}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === 0}
                        aria-label={`Move ${title} up`}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={index === form.course_ids.length - 1}
                        aria-label={`Move ${title} down`}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${title}`}
                        onClick={() =>
                          set(
                            "course_ids",
                            form.course_ids.filter((other) => other !== id),
                          )
                        }
                      >
                        <X className="size-4" />
                      </Button>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" disabled={save.isPending} className="gap-1.5">
                {editingId ? (
                  "Save changes"
                ) : (
                  <>
                    <Plus className="size-4" /> Create draft path
                  </>
                )}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={reset}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {paths.isPending ? (
        <SkeletonLines count={4} />
      ) : paths.isError ? (
        <ErrorState onRetry={() => void paths.refetch()} />
      ) : (
        <div className="grid gap-3">
          {paths.data.map((path) => (
            <Card
              key={path.id}
              className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-semibold">{path.title}</p>
                  <Badge variant="outline" className="text-xs capitalize">
                    {path.status}
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    {path.category}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {path.role} · {path.total_hours} hours · {path.courses.length} courses
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/learning-paths/${path.id}`}>View</Link>
                </Button>
                <Button variant="outline" size="sm" onClick={() => edit(path)}>
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={publish.isPending}
                  onClick={() => publish.mutate(path)}
                >
                  {path.status === "published" ? "Unpublish" : "Publish"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Delete ${path.title}`}
                  onClick={() => setDeleting(path)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete learning path?"
        description={
          deleting ? `Remove "${deleting.title}"? Course enrollments are unaffected.` : undefined
        }
        confirmLabel="Delete"
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}
