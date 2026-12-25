"use client";

import * as React from "react";
import Link from "next/link";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuthPromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The path to return to after the user signs in or registers.
   * Defaults to the current page if omitted.
   */
  next?: string;
  /**
   * Optional context line shown below the title explaining why auth is needed.
   * E.g. "Create a free account to enroll in this course and track your progress."
   */
  message?: string;
}

/**
 * In-context sign-in prompt shown when a guest triggers a protected action.
 * Returns the user via `?next=<path>`.
 */
export function AuthPromptDialog({
  open,
  onOpenChange,
  next,
  message = "A free account saves your progress.",
}: AuthPromptDialogProps) {
  const nextParam = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm text-center" showCloseButton={false}>
        <DialogHeader className="px-10 text-center">
          <DialogTitle>Sign in to continue</DialogTitle>
          <DialogDescription className="break-words text-sm">
            {message}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex flex-col gap-3">
          <Button asChild className="w-full">
            <Link href={`/register${nextParam}`}>Create a free account</Link>
          </Button>
          <Button variant="outline" asChild className="w-full">
            <Link href={`/login${nextParam}`}>Sign in</Link>
          </Button>
        </div>

        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2"
            aria-label="Close"
          >
            <X />
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
