import { expect, test, type Page } from "@playwright/test";

const SWEEP_VIEWPORTS = [
  [320, 568],
  [375, 812],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;

const PUBLIC_ROUTES = ["/", "/pricing", "/login", "/register", "/offline"] as const;

const AUTH_RESPONSIVE_ROUTES = [
  "/dashboard",
  "/courses/0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d/learn",
  "/judge",
  "/labs",
  "/assessments",
  "/checkout/cs-paid-demo",
  "/profile",
  "/rank",
  "/admin",
] as const;

async function dismissCookieBanner(page: Page) {
  const essential = page.getByRole("button", { name: "Essential only" });
  if (await essential.isVisible({ timeout: 2500 }).catch(() => false)) {
    await essential.click().catch(() => {});
  }
}

async function dismissDialogs(page: Page) {
  const skipTour = page.getByRole("button", { name: "Skip tour" });
  if (await skipTour.isVisible({ timeout: 500 }).catch(() => false)) {
    await skipTour.click().catch(() => {});
  }
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  if (await skip.isVisible({ timeout: 2000 }).catch(() => false)) {
    await skip.click().catch(() => {});
  }
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible({ timeout: 500 }).catch(() => false)) {
    await page.keyboard.press("Escape").catch(() => {});
    await dialog.waitFor({ state: "hidden", timeout: 2000 }).catch(() => {});
  }
}

for (const [width, height] of SWEEP_VIEWPORTS) {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} has no horizontal overflow or runtime errors at ${width}×${height}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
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

test("auth preserves ?next= and ?plan= across login and register without cookie banner overlap", async ({ page }) => {
  await page.goto("/register?plan=pro");
  await expect(page.getByText("Create your account to continue with the Pro plan.")).toBeVisible();

  // Verify on short mobile viewport (375×667) that CookieBanner does not overlap the Sign in link
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.getByRole("region", { name: "Cookie consent" })).toBeVisible({ timeout: 5000 });
  const signInLink = page.getByRole("link", { name: "Sign in" });
  await signInLink.scrollIntoViewIfNeeded();
  await signInLink.click();
  await expect(page).toHaveURL(/\/login/);

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/login?next=/cart");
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

test("demo auth persists sessions and supports registration and logout", async ({ page }) => {
  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.reload();
  await dismissDialogs(page);
  await dismissCookieBanner(page);
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible({ timeout: 10_000 });

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);

  const email = `playwright-${Date.now()}@zapsters.dev`;
  await page.goto("/register");
  const registerForm = page.locator("form").last();
  await registerForm.locator('input[name="display_name"]').fill("Playwright Learner");
  await registerForm.locator('input[name="email"]').fill(email);
  await registerForm.locator('input[name="password"]').fill("Playwright1!");
  await registerForm.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/thank-you/);

  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible({ timeout: 10_000 });
  await dismissCookieBanner(page);
  await dismissDialogs(page);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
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

  await dismissDialogs(page);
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

test("authenticated app & admin routes have no horizontal overflow across mobile, tablet, and desktop", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("admin@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("admin123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  for (const [width, height] of [
    [320, 568],
    [375, 812],
    [768, 1024],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const route of AUTH_RESPONSIVE_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await dismissDialogs(page);
      const dims = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dims.document, `${route} at ${width}×${height}: ${JSON.stringify(dims)}`).toBeLessThanOrEqual(dims.viewport + 1);
      expect(dims.body, `${route} at ${width}×${height}: ${JSON.stringify(dims)}`).toBeLessThanOrEqual(dims.viewport + 1);
    }
  }

  await page.goto("/admin/analytics");
  await dismissDialogs(page);
  await expect(page.getByRole("heading", { name: "Learning signal" })).toBeVisible({ timeout: 10000 });
  await expect(page.getByText("Recorded events")).toBeVisible();
  await expect(page.getByText("Learning hours")).toHaveCount(0);

  // Admin account without learner ProgressContext shows calm role-appropriate state instead of red error
  await page.goto("/dashboard");
  await dismissDialogs(page);
  await expect(page.getByText(/Staff workspace active/i)).toBeVisible({ timeout: 10000 });

  await page.goto("/rank");
  await expect(page.getByRole("heading", { name: "No learner rank yet" })).toBeVisible({ timeout: 10000 });

  expect(errors).toEqual([]);
});

test("end-to-end learning journey: discover course, view details, navigate lessons, open lab & assessment, review progress", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  // 1. Discover course on /courses
  await page.goto("/courses");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 2. Open course details
  await page.goto("/courses/0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d");
  await expect(page.getByRole("heading", { name: "Networking Basics" })).toBeVisible();

  // 3. Enter learning player & navigate between lessons
  await page.goto("/courses/0a1b2c3d-4e5f-4a6b-7c8d-9e0f1a2b3c4d/learn");
  await expect(page.getByRole("heading", { level: 1, name: "Why the OSI model still matters" })).toBeVisible();
  await page.getByRole("button", { name: /IPv4 addressing and subnets/i }).click();
  await expect(page.getByRole("heading", { level: 1, name: "IPv4 addressing and subnets" })).toBeVisible();

  // 4. Open practical lab
  await page.goto("/labs");
  await expect(page.getByRole("link", { name: /Linux Fundamentals/i })).toBeVisible();
  await page.getByRole("link", { name: /Linux Fundamentals/i }).click();
  await expect(page).toHaveURL(/\/labs\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 5. Open assessment
  await page.goto("/assessments");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 6. Review progress on /rank and /profile
  await page.goto("/rank");
  await expect(page.getByRole("heading", { name: /Rank & Credentials/i })).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  expect(errors).toEqual([]);
});

test("labs workflow: open lab, inspect instructions, start session, and verify end-session confirmation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  await page.goto("/labs");
  await page.getByRole("link", { name: /Linux Fundamentals/i }).click();
  await expect(page).toHaveURL(/\/labs\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const notebookLink = page.getByRole("link", { name: /Open notebook/i });
  if (await notebookLink.isVisible({ timeout: 2000 }).catch(() => false)) {
    await notebookLink.click();
    await expect(page).toHaveURL(/\/notebook/);
    await page.goBack();
  }

  const startBtn = page.getByRole("button", { name: /Start lab|Launch lab|Resume session/i }).first();
  if (await startBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await startBtn.click();
    await expect(page).toHaveURL(/\/session\//, { timeout: 10000 });
    await expect(page.getByText("Simulated sandbox shell")).toBeVisible({ timeout: 10000 });
    await dismissCookieBanner(page);

    await page.getByRole("button", { name: "End session" }).click();
    await expect(page.getByRole("region", { name: "Confirm end session" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("region", { name: "Confirm end session" })).toBeHidden();
  }

  expect(errors).toEqual([]);
});

test("assessments workflow: filter by category, open blueprint, start attempt, flag and navigate questions", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("demo@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await dismissDialogs(page);

  await page.goto("/assessments");
  await expect(page.getByRole("button", { name: /All Assessments/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Official Practice Exams/i })).toHaveCount(0);

  await page.getByRole("link", { name: /View Exam Blueprint/i }).first().click();
  await expect(page).toHaveURL(/\/assessments\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const startBtn = page.getByRole("button", { name: /Start|Begin|Resume/i }).first();
  if (await startBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await startBtn.click();
    await expect(page).toHaveURL(/\/attempt\//, { timeout: 10000 });
    const flagBtn = page.getByRole("button", { name: /^Flag$/i });
    if (await flagBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await flagBtn.click();
      await expect(page.getByRole("button", { name: /^Flagged$/i })).toHaveAttribute("aria-pressed", "true");
    }
    const q2 = page.getByRole("button", { name: "Go to question 2" });
    if (await q2.isVisible({ timeout: 2000 }).catch(() => false)) {
      await q2.click();
      await expect(q2).toHaveAttribute("aria-current", "step");
    }
  }

  expect(errors).toEqual([]);
});

test("instructor workflow: dashboard, portfolio filtering, and role-scoped actions", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("instructor@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("instructor123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/instructor");
  await expect(page.getByRole("heading", { name: "Instructor Portal" })).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole("link", { name: /Author new course/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Published" }).click();
  await expect(page.getByRole("button", { name: "Published" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Filter instructor course portfolio").fill("zzzz-no-match");
  await expect(page.getByRole("heading", { name: "No matching courses" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("admin workflow: all admin consoles, tables, course authoring, and responsive checks", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/login");
  await dismissCookieBanner(page);
  await page.getByLabel("Email").fill("admin@zapsters.dev");
  await page.getByRole("textbox", { name: "Password" }).fill("admin123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const adminRoutes = [
    { path: "/admin", heading: "Admin console" },
    { path: "/admin/users", heading: "Users" },
    { path: "/admin/courses", heading: "Courses" },
    { path: "/admin/courses/new", heading: /New course/i },
    { path: "/admin/curriculum", heading: /Paths, Categories/i },
    { path: "/admin/labs", heading: "Labs" },
    { path: "/admin/problems", heading: "Problems" },
    { path: "/admin/orders", heading: "Orders" },
    { path: "/admin/reviews", heading: /Credential reviews/i },
    { path: "/admin/support", heading: /Support/i },
    { path: "/admin/audit", heading: /Audit/i },
  ] as const;

  for (const r of adminRoutes) {
    await page.goto(r.path);
    await dismissDialogs(page);
    await expect(page.getByRole("heading", { name: r.heading })).toBeVisible({ timeout: 10000 });
  }

  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const path of ["/admin/users", "/admin/courses", "/admin/orders", "/admin/audit"]) {
      await page.goto(path);
      await page.waitForLoadState("domcontentloaded");
      await dismissDialogs(page);
      const dims = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dims.document, `${path} at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
      expect(dims.body, `${path} at ${width}×${height}`).toBeLessThanOrEqual(dims.viewport + 1);
    }
  }

  expect(errors).toEqual([]);
});
