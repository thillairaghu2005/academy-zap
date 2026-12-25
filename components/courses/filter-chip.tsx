import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Button type="button" variant="outline" onClick={onRemove} className="h-auto min-h-11 max-w-full whitespace-normal text-left text-sm">
      {label}<X className="size-4" aria-hidden="true" /><span className="sr-only">Remove filter</span>
    </Button>
  );
}
