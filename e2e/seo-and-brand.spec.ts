import { expect, test } from "@playwright/test";

const PUBLIC_SEO_ROUTES = [
  "/",
  "/learning-paths",
  "/courses",
  "/labs",
  "/judge",
  "/assessments",
  "/pricing",
  "/faq",
  "/legal/privacy",
  "/legal/terms",
] as const;

for (const route of PUBLIC_SEO_ROUTES) {
  test(`SEO, brand, and theme invariants hold on ${route}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const response = await page.goto(route);
    expect(response?.status(), `${route} HTTP status`).toBe(200);
    await page.waitForLoadState("domcontentloaded");

    const title = await page.title();
    expect(title.trim().length, `${route} <title>`).toBeGreaterThan(5);
    expect(title).not.toContain("Climb");

    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description?.trim().length ?? 0, `${route} meta description`).toBeGreaterThan(20);
    expect(description).not.toMatch(/TryHackMe|HackerRank/i);

    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical, `${route} canonical`).toBeTruthy();
    expect(canonical).not.toContain("zapsters.dev");

    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toBeVisible();

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/to be configured/i);

    // Set on hydration, so wait for it.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    const colorScheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(colorScheme).toContain("light");

    expect(errors).toEqual([]);
  });
}

test("robots.txt, sitemap.xml, and llms.txt serve valid Academy-Zap content", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Allow: /learning-paths");
  expect(robotsText).not.toContain("zapsters.dev");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain("<urlset");
  expect(sitemapText).toContain("/learning-paths");
  expect(sitemapText).not.toContain("zapsters.dev");

  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  const llmsText = await llms.text();
  expect(llmsText).toContain("Zapsters Academy");
  expect(llmsText).toContain("LEARN → BUILD → PROVE");
});

for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1440, 900],
] as const) {
  for (const route of ["/", "/learning-paths", "/assessments"] as const) {
    test(`${route} has zero horizontal overflow at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await expect(page.locator("h1")).toBeVisible();

      const dims = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dims.scrollWidth, `${route} at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
    });
  }
}

test("interactive micro-interactions: clearable search and login validation feedback", async ({ page }) => {
  await page.goto("/courses");
  const search = page.getByRole("textbox", { name: "Search courses", exact: true });
  await search.fill("Cloud");
  const clearBtn = page.getByRole("button", { name: "Clear search input" });
  await expect(clearBtn).toBeVisible();
  await clearBtn.click();
  await expect(search).toHaveValue("");

  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
});
