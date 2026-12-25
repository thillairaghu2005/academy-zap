import { AuthBackdrop } from "@/components/auth/auth-backdrop";
import { Card } from "@/components/ui/card";
import { PageContainer } from "@/components/shared/page-container";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CodeEditorSkeleton,
  SkeletonGrid,
  SkeletonCourseGrid,
  SkeletonLabGrid,
  SkeletonPageHeader,
  SkeletonLines,
  TerminalSkeleton,
} from "@/components/shared/skeletons";

export function AppRouteLoading() {
  return (
    <PageContainer role="status" aria-busy="true" aria-label="Loading page">
      <SkeletonPageHeader />
      <div className="mt-8">
        <SkeletonGrid count={6} />
      </div>
    </PageContainer>
  );
}

export function PublicPageLoading() {
  return (
    <PageContainer role="status" aria-busy="true" aria-label="Loading page">
      <SkeletonPageHeader />
      <div className="mt-8">
        <SkeletonGrid count={6} />
      </div>
    </PageContainer>
  );
}

export function AuthPageLoading() {
  return (
    <AuthBackdrop>
      <div role="status" aria-busy="true" aria-label="Loading" className="space-y-6 rounded-xl border border-border bg-card p-6 text-center">
        <Skeleton className="mx-auto size-12 rounded-2xl" />
        <Skeleton className="mx-auto h-6 w-2/3" />
        <Skeleton className="mx-auto h-4 w-1/2" />
        <div className="mt-8 space-y-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    </AuthBackdrop>
  );
}

export function CourseCatalogLoading() {
  return (
    <PageContainer role="status" aria-busy="true" aria-label="Loading courses">
      <SkeletonPageHeader />
      <div className="mt-6">
        <SkeletonCourseGrid count={6} />
      </div>
    </PageContainer>
  );
}

export function LabCatalogLoading() {
  return (
    <PageContainer role="status" aria-busy="true" aria-label="Loading labs">
      <SkeletonPageHeader />
      <div className="mt-6">
        <SkeletonLabGrid count={6} />
      </div>
    </PageContainer>
  );
}

export function CourseDetailLoading() {
  return (
    <PageContainer role="status" aria-busy="true" aria-label="Loading course">
      <SkeletonPageHeader />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <SkeletonLines count={8} />
        <Card className="h-80 p-5">
          <SkeletonLines count={5} />
        </Card>
      </div>
    </PageContainer>
  );
}

export function JudgeListLoading() {
  return (
    <PageContainer className="max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <Card className="h-72 overflow-hidden rounded-3xl border-border bg-card p-8">
        <SkeletonLines count={3} className="max-w-xl" />
      </Card>
      <Card className="mt-8 p-5">
        <SkeletonLines count={2} className="max-w-full" />
      </Card>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <SkeletonGrid count={6} className="col-span-2 grid-cols-1 md:grid-cols-2" />
      </div>
    </PageContainer>
  );
}

export function JudgeDetailLoading() {
  return (
    <PageContainer>
      <SkeletonLines count={2} className="max-w-xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <SkeletonLines count={8} />
        <Card className="h-[520px] overflow-hidden p-0">
          <CodeEditorSkeleton />
        </Card>
      </div>
    </PageContainer>
  );
}

export function LabsListLoading() {
  return (
    <PageContainer>
      <SkeletonLines count={2} className="max-w-xl" />
      <div className="mt-6">
        <SkeletonGrid count={6} />
      </div>
    </PageContainer>
  );
}

export function LabDetailLoading() {
  return (
    <PageContainer>
      <SkeletonLines count={2} className="max-w-xl" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <SkeletonLines count={8} />
        <Card className="h-64 p-4">
          <SkeletonLines count={4} />
        </Card>
      </div>
    </PageContainer>
  );
}

export function LabSessionLoading() {
  return (
    <PageContainer>
      <SkeletonLines count={2} className="max-w-md" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card className="h-[420px] overflow-hidden p-0">
          <TerminalSkeleton />
        </Card>
        <div className="flex flex-col gap-4">
          <SkeletonLines count={5} />
          <SkeletonLines count={3} />
        </div>
      </div>
    </PageContainer>
  );
}
