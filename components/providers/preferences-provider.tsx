"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";

import { useSession } from "@/components/providers/session-provider";
import { DEFAULT_PREFERENCES } from "@/lib/contracts/account";
import { getAccount } from "@/lib/fixtures/services/account";

/** The signed-in learner's saved preferences; the defaults for anyone else. */
export function usePreferences() {
  const { user } = useSession();
  const account = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => getAccount(user!),
    enabled: Boolean(user),
  });
  return {
    preferences: (user && account.data?.preferences) || DEFAULT_PREFERENCES,
    isLoading: account.isLoading,
  };
}

/** Applies font size and reduced motion to the whole app (styles in globals.css). */
export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { font_size, reduced_motion } = usePreferences().preferences;
  React.useEffect(() => {
    const { dataset } = document.documentElement;
    dataset.fontSize = font_size;
    dataset.reducedMotion = String(reduced_motion);
  }, [font_size, reduced_motion]);
  return <MotionConfig reducedMotion={reduced_motion ? "always" : "user"}>{children}</MotionConfig>;
}
