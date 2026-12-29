"use client";

import * as React from "react";

/** The `#token=` of an emailed link: undefined while reading, null when there is none. */
export function useHashToken(): string | null | undefined {
  const [token, setToken] = React.useState<string | null | undefined>(undefined);
  React.useEffect(() => {
    const read = () => {
      const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
      // Drop the token from the address bar so history and analytics don't keep it.
      if (found) window.history.replaceState(null, "", window.location.pathname);
      setToken((current) => found ?? current ?? null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return token;
}
