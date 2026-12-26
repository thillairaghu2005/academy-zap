#!/usr/bin/env node
/**
 * Idempotent local sync script for Academy-Zap's workspace specialist skills.
 * Clones upstream repositories into an OS temp directory (never inside .agents/skills/)
 * and copies complete skill packages directly one level under .agents/skills/.
 *
 * Usage: node scripts/sync-skills.mjs
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const SKILLS_ROOT = path.join(ROOT, ".agents", "skills");
const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "academy-zap-skills-"));

const REPOS = {
  anthropics: "https://github.com/anthropics/skills.git",
  uiux: "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git",
  mblode: "https://github.com/mblode/agent-skills.git",
  webAssets: "https://github.com/alonw0/web-asset-generator.git",
  slides: "https://github.com/zarazhangrui/frontend-slides.git",
  superpowers: "https://github.com/obra/superpowers.git",
  playwright: "https://github.com/lackeyjb/playwright-skill.git",
  expo: "https://github.com/expo/skills.git",
  iosSim: "https://github.com/conorluddy/ios-simulator-skill.git",
  marketing: "https://github.com/coreyhaines31/marketingskills.git",
  trailofbits: "https://github.com/trailofbits/skills.git",
  ffuf: "https://github.com/jthack/ffuf_claude_skill.git",
};

const MAPPINGS = [
  ...["frontend-design", "web-artifacts-builder", "canvas-design", "webapp-testing", "mcp-builder", "skill-creator"].map(
    (name) => ({ repo: "anthropics", src: `skills/${name}`, dest: name }),
  ),
  { repo: "uiux", src: ".claude/skills/ui-ux-pro-max", dest: "ui-ux-pro-max", license: "LICENSE" },
  { repo: "mblode", src: "skills/ui-animation", dest: "ui-animation", license: "LICENSE" },
  { repo: "webAssets", src: "skills/web-asset-generator", dest: "web-asset-generator", license: "LICENSE" },
  { repo: "slides", src: "plugins/frontend-slides/skills/frontend-slides", dest: "frontend-slides", license: "LICENSE" },
  ...[
    "using-superpowers",
    "brainstorming",
    "writing-plans",
    "executing-plans",
    "systematic-debugging",
    "test-driven-development",
    "verification-before-completion",
    "requesting-code-review",
    "receiving-code-review",
    "dispatching-parallel-agents",
  ].map((name) => ({ repo: "superpowers", src: `skills/${name}`, dest: name, license: "LICENSE" })),
  { repo: "playwright", src: "skills/playwright-skill", dest: "playwright-skill" },
  { repo: "expo", src: "plugins/expo/skills/expo-overview", dest: "expo-overview", license: "LICENSE" },
  { repo: "iosSim", src: "ios-simulator-skill/skills/ios-simulator-skill", dest: "ios-simulator-skill", license: "LICENSE.md" },
  ...["copywriting", "content-strategy", "seo-audit", "marketing-psychology", "ai-seo", "pricing", "programmatic-seo", "ab-testing"].map(
    (name) => ({ repo: "marketing", src: `skills/${name}`, dest: name, license: "LICENSE" }),
  ),
  ...["codeql", "semgrep", "sarif-parsing"].map((name) => ({
    repo: "trailofbits",
    src: `plugins/static-analysis/skills/${name}`,
    dest: name,
    license: "LICENSE",
  })),
  { repo: "trailofbits", src: "plugins/sharp-edges/skills/sharp-edges", dest: "sharp-edges", license: "LICENSE" },
  { repo: "trailofbits", src: "plugins/differential-review/skills/differential-review", dest: "differential-review", license: "LICENSE" },
  { repo: "trailofbits", src: "plugins/variant-analysis/skills/variant-analysis", dest: "variant-analysis", license: "LICENSE" },
  { repo: "trailofbits", src: "plugins/fp-check/skills/fp-check", dest: "fp-check", license: "LICENSE" },
  { repo: "trailofbits", src: "plugins/supply-chain-risk-auditor/skills/supply-chain-risk-auditor", dest: "supply-chain-risk-auditor", license: "LICENSE" },
  { repo: "ffuf", src: "ffuf-skill", dest: "ffuf-web-fuzzing" },
];

fs.mkdirSync(SKILLS_ROOT, { recursive: true });

try {
  const cloned = new Map();
  for (const [key, url] of Object.entries(REPOS)) {
    const dest = path.join(TMP_ROOT, key);
    execFileSync("git", ["-c", "advice.detachedHead=false", "clone", "--depth", "1", "--quiet", url, dest], {
      stdio: "inherit",
    });
    cloned.set(key, dest);
  }

  for (const item of MAPPINGS) {
    const src = path.join(cloned.get(item.repo), item.src);
    const dest = path.join(SKILLS_ROOT, item.dest);
    if (!fs.existsSync(src)) {
      console.warn(`[SKIP] Missing ${item.repo}:${item.src}`);
      continue;
    }
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(src, dest, { recursive: true });
    if (item.license) {
      const licSrc = path.join(cloned.get(item.repo), item.license);
      if (fs.existsSync(licSrc) && !fs.existsSync(path.join(dest, "LICENSE")) && !fs.existsSync(path.join(dest, "LICENSE.txt"))) {
        fs.copyFileSync(licSrc, path.join(dest, "UPSTREAM-LICENSE"));
      }
    }
    console.log(`[SYNCED] ${item.dest}`);
  }

  console.log("\nNote: Run GSD Core separately via:");
  console.log("  npx --yes @opengsd/gsd-core@latest --antigravity --local --profile=core");
  console.log("Note: Local adapters shadcn-ui/SKILL.md and insecure-defaults/SKILL.md are preserved.");
} finally {
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
}
