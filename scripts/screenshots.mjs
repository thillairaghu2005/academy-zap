// Screenshots routes at 390/768/1440px and lists design-system violations.
// Needs a demo-mode dev server. Usage:
//   node scripts/screenshots.mjs <role> <outDir> <route>...
//   role: guest | student | admin | author | super_admin | intern
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3001";
const accounts = {
  student: ["demo@zapsters.dev", "demo123"],
  admin: ["admin@zapsters.dev", "admin123"],
  author: ["instructor@zapsters.dev", "instructor123"],
  super_admin: ["superadmin@zapsters.dev", "superadmin123"],
  intern: ["intern@zapsters.dev", "intern123"],
};

const [role, outDir, ...routes] = process.argv.slice(2);
if (!outDir || !routes.length || (role !== "guest" && !accounts[role])) {
  console.error("usage: node scripts/screenshots.mjs <role> <outDir> <route>...");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: BASE, reducedMotion: "reduce" });
const page = await context.newPage();

await page.goto("/login");
await page.getByRole("button", { name: "Essential only" }).click();
if (role !== "guest") {
  await page.getByLabel("Email").fill(accounts[role][0]);
  await page.getByRole("textbox", { name: "Password" }).fill(accounts[role][1]);
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

function audit() {
  const found = new Set();
  for (const el of document.querySelectorAll("body *")) {
    // Next dev overlay and third-party widgets are not ours.
    if (el.closest("nextjs-portal, .monaco-editor, .xterm")) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const style = getComputedStyle(el);
    const name = `<${el.tagName.toLowerCase()} class="${(el.getAttribute("class") ?? "").slice(0, 80)}">`;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
    if (text && parseFloat(style.fontSize) < 13) found.add(`small ${style.fontSize} "${text.slice(0, 30)}" ${name}`);
    if (style.backgroundImage.includes("gradient")) found.add(`gradient ${name}`);
    // Tailwind leaves fully transparent shadow layers behind; ignore those.
    const shadows = style.boxShadow.split(/,(?![^(]*\))/).filter((s) => !/rgba\(0, 0, 0, 0\)|\/ 0\)|^none$/.test(s.trim()));
    if (shadows.some((s) => !/0px 0px 0px/.test(s))) found.add(`shadow ${name}`);
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) found.add("horizontal overflow");
  return [...found];
}

for (const route of routes) {
  const slug = route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
    // First-visit dialog ("Choose your goal") would cover the page.
    const skip = page.getByRole("button", { name: "Skip", exact: true });
    if (await skip.isVisible()) await skip.click();
    await page.screenshot({ path: `${outDir}/${role}-${slug}-${width}.png`, fullPage: true });
    const found = await page.evaluate(audit);
    console.log(`\n${route} @${width} (landed on ${new URL(page.url()).pathname}): ${found.length} findings`);
    for (const line of found.slice(0, 25)) console.log(`  ${line}`);
  }
}
await browser.close();
