import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem { label: string; href?: string; }

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      {items.map((item, index) => (
        <span key={`${item.href ?? item.label}-${item.label}`} className="flex min-h-11 min-w-0 items-center gap-1.5">
          {index > 0 ? <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" /> : null}
          {item.href && index < items.length - 1 ? <Link href={item.href} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:text-foreground">{item.label}</Link> : <span aria-current={index === items.length - 1 ? "page" : undefined}>{item.label}</span>}
        </span>
      ))}
    </nav>
  );
}
