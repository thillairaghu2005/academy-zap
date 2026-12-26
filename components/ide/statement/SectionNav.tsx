"use client";

import * as React from "react";
import { Search } from "lucide-react";

import styles from "../ide.module.css";
import { AUTH_MODE } from "@/lib/config";
import { STATEMENT_SECTIONS } from "./statement-sections";

// STATEMENT_SECTIONS data lives in ./statement-sections.ts so this file is a
// pure React module for Vite/react-refresh Fast Refresh. Import from there.

// Hints, editorial and discussion are demo placeholders.
const SECTIONS = STATEMENT_SECTIONS.filter(
  ({ id }) => AUTH_MODE === "demo" || !["hints", "editorial", "discussion"].includes(id),
);

export function SectionNav({ activeId, onSearch, onNavigate }: { activeId: string; onSearch: () => void; onNavigate: (id: string) => void }) {
  return (
    <nav className={styles.sectionNav} aria-label="Problem sections">
      <div className={styles.sectionNavScroller} role="tablist" aria-label="Statement section navigation">
        {SECTIONS.map((section) => (
          <button
            type="button"
            key={section.id}
            role="tab"
            aria-selected={activeId === section.id}
            className={activeId === section.id ? styles.sectionNavActive : ""}
            onClick={() => onNavigate(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>
      <button type="button" className={styles.statementSearchButton} onClick={onSearch} aria-label="Search statement" title="Search statement (⌘F)">
        <Search size={14} aria-hidden="true" />
        <span>⌘F</span>
      </button>
    </nav>
  );
}
