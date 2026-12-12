import { expect, test, type Page } from "@playwright/test";

const SWEEP_VIEWPORTS = [
  [320, 568],
  [375, 812],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
] as const;

const PUBLIC_ROUTES = ["/", "/pricing", "/login", "/register", "/offline"] as const;

async function dismissCookieBanner(page: Page) {
  const essential = page.getByRole("button", { name: "Essential only" });
  if (await essential.isVisible({ timeout: 1000 }).catch(() => false)) {
    await essential.click();
  }
}

for (const [width, height] of SWEEP_VIEWPORTS) {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} has no horizontal overflow or runtime errors at ${width}×${height}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error" && !msg.text().includes("unpkg.com/react-scan")) {
          errors.push(msg.text());
        }
      });

      await page.setViewportSize({ width, height });
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");

      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect(errors, `Console/page errors on ${route}: ${errors.join("; ")}`).toEqual([]);
    });
  }
}

test("auth preserves ?next= and ?plan= across login and register", async ({ page }) => {
  await page.goto("/register?plan=pro");
  await expect(page.getByText("Create your account to continue with the Pro plan.")).toBeVisible();

  await page.goto("/login?next=/cart");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").isVisible().catch(() => false);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register\?next=%2Fcart/);
  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fcart/);
});

test("signed-out /support and /checkout/billing redirect to login with ?next=", async ({ page }) => {
  await page.goto("/support");
  await expect(page).toHaveURL(/\/login\?next=%2Fsupport/);

  await page.goto("/checkout/billing");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout%2Fbilling/);
});

test("authenticated student workflows: dashboard, challenges redirect, learning player, interviews, assessments, cart", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  // Dismiss onboarding modal if open
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible({ timeout: 2000 }).catch(() => false)) {
    await page.keyboard.press("Escape");
  }

  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole("heading", { name: "How the climb works" })).toHaveCount(0);

  await page.goto("/challenges");
  await expect(page).toHaveURL(/\/judge$/);

  await page.goto("/interviews");
  await expect(page.getByRole("heading", { name: "Live Interview Rooms Are Coming Soon" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse mentors" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Practice in Judge/ })).toBeVisible();

  await page.goto("/assessments");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/cart");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.goto("/courses/0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d/learn");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  expect(errors).toEqual([]);
});

test("admin analytics shows honest session metrics without fabricated learning hours", async ({ page }) => {
  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("admin@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("admin123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/admin/analytics");
  const tourDialog = page.getByRole("dialog", { name: "Tour the admin console" });
  if (await tourDialog.isVisible({ timeout: 2000 }).catch(() => false)) {
    await page.getByRole("button", { name: "Skip tour" }).click();
  }
  await expect(page.getByRole("heading", { name: "Learning signal" })).toBeVisible({ timeout: 10000 });
  await expect(page.getByText("Recorded events")).toBeVisible();
  await expect(page.getByText("Learning hours")).toHaveCount(0);
});
