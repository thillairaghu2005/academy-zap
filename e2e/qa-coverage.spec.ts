import { expect, test, type Page } from "@playwright/test";

const QA_VIEWPORTS = [
  [320, 568],
  [375, 812],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
] as const;

const UNCOVERED_PUBLIC_ROUTES = [
  "/faq",
  "/thank-you",
  "/legal/privacy",
  "/legal/terms",
] as const;

async function dismissCookieBanner(page: Page) {
  const essential = page.getByRole("button", { name: "Essential only" });
  if (await essential.isVisible({ timeout: 2000 }).catch(() => false)) {
    await essential.click().catch(() => {});
  }
}

async function dismissDialogs(page: Page) {
  const skipTour = page.getByRole("button", { name: "Skip tour" });
  if (await skipTour.isVisible({ timeout: 500 }).catch(() => false)) {
    await skipTour.click().catch(() => {});
  }
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible({ timeout: 500 }).catch(() => false)) {
    await page.keyboard.press("Escape").catch(() => {});
  }
}

for (const [width, height] of QA_VIEWPORTS) {
  for (const route of UNCOVERED_PUBLIC_ROUTES) {
    test(`${route} has no horizontal overflow or errors at ${width}×${height}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const dims = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dims.document, `${route} at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
      expect(dims.body, `${route} at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
      expect(errors).toEqual([]);
    });
  }
}

test("support workflow: create ticket, open thread, and post reply", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  await page.goto("/support/new");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByLabel(/Subject/i).fill("QA test ticket for lab environment");
  await page.getByLabel(/What happened/i).fill("Verifying end-to-end support ticket creation and reply flow.");
  await dismissCookieBanner(page);
  await page.getByRole("button", { name: "Open ticket" }).click();

  await expect(page).toHaveURL(/\/support\/.+/, { timeout: 10000 });
  await expect(page.getByText("QA test ticket for lab environment")).toBeVisible({ timeout: 10000 });

  const replyBox = page.getByRole("textbox").last();
  await replyBox.fill("Follow-up reply from QA check.");
  await page.getByRole("button", { name: /Send|Reply/i }).click();
  await expect(page.getByText("Follow-up reply from QA check.")).toBeVisible({ timeout: 10000 });

  expect(errors).toEqual([]);
});

test("student secondary routes: learning paths, judge IDE, badges, guilds, mentors across mobile & desktop", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  // Learning paths & detail
  await page.goto("/learning-paths");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const firstPath = page.locator('a[href^="/learning-paths/"]').first();
  if (await firstPath.isVisible({ timeout: 2000 }).catch(() => false)) {
    await firstPath.click();
    await expect(page).toHaveURL(/\/learning-paths\/.+/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  // Judge IDE responsive check
  await page.goto("/judge");
  const firstProblem = page.locator('a[href^="/judge/"]').first();
  await expect(firstProblem).toBeVisible({ timeout: 10000 });
  await firstProblem.click();
  await expect(page).toHaveURL(/\/judge\/.+/);

  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    const dims = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(dims.document, `Judge IDE at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
  }

  // Badges, guilds, mentors
  for (const route of ["/rank/badges", "/guilds", "/mentors"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 10000 });
  }

  expect(errors).toEqual([]);
});

test("admin operations: course form validation, user filtering, and support queue", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("admin@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("admin123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  // Course form validation on empty submit
  await page.goto("/admin/courses/new");
  await dismissDialogs(page);
  await expect(page.getByRole("heading", { name: /New course/i })).toBeVisible({ timeout: 10000 });
  await dismissDialogs(page);
  await page.locator('button[type="submit"]').first().click();
  // The builder uses native validation: an empty title stops the save.
  await expect(page.locator("input:invalid").first()).toBeVisible({ timeout: 5000 });
  await expect(page).toHaveURL(/\/admin\/courses\/new$/);

  // Admin users search
  await page.goto("/admin/users");
  await dismissDialogs(page);
  await page.getByRole("searchbox", { name: "Search users" }).fill("Priya");
  await expect(page.getByText("Priya Nair")).toBeVisible();

  // Admin support queue
  await page.goto("/admin/support");
  await dismissDialogs(page);
  await expect(page.getByRole("heading", { name: /Support/i })).toBeVisible();

  expect(errors).toEqual([]);
});
