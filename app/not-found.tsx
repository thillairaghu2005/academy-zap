"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BlockGround, ColorBlocks } from "@/components/shared/color-blocks";
import { PageContainer } from "@/components/shared/page-container";

export default function NotFound() {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/courses?q=${encodeURIComponent(trimmed)}` : "/courses");
  };

  return (
    <PageContainer className="relative isolate flex min-h-[70vh] flex-col items-center justify-center text-center" as="main" id="main-content">
      <BlockGround />
      <ColorBlocks shape="stepped" className="left-[5%] top-10" />
      <ColorBlocks shape="bar" className="right-[5%] top-10" />
      <ColorBlocks shape="zigzag" className="bottom-10 left-[8%]" />
      <ColorBlocks shape="ell" className="bottom-10 right-[6%]" />
      <p className="font-mono text-sm font-medium tracking-widest text-muted-foreground">
        404
      </p>
      <h1 className="mt-4 font-display text-h1">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        We couldn&apos;t find the page you&apos;re looking for. It might have been moved or deleted.
      </p>
      <div className="mt-8 flex flex-col sm:flex-row items-center gap-3">
        <Button asChild size="lg">
          <Link href="/">Return home</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/courses">Browse courses</Link>
        </Button>
      </div>
      <form onSubmit={handleSubmit} className="mt-12 w-full max-w-md pt-4">
        <label htmlFor="not-found-search" className="mb-3 block text-sm text-muted-foreground">
          Looking for a specific course?
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="not-found-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search courses..."
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
