"use client";

import * as React from "react";

/**
 * Enforces the Academy's single light-mode theme on the document root.
 */
export function ThemeManager() {
  React.useEffect(() => {
    document.documentElement.dataset.theme = "light";
  }, []);

  return null;
}