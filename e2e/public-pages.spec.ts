import { expect, test } from "@playwright/test";

test("the landing page links all work", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const links = await page.locator("a[href^='/']").evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute("href")!))]);
  expect(links.length).toBeGreaterThan(8);
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
  await expect(page.getByText("Coming soon").first()).toBeVisible();
});

test("the waiting list form shows every field", async ({ page }) => {
  // Never submitted here: that would put a made-up person on the real list.
  await page.goto("/#waitlist");
  for (const label of ["Name", "Phone number", "Email", "City or region", "PIN code"]) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  }
});

test("no page scrolls sideways on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", "/for-clinics", "/product", "/features", "/pricing", "/faq", "/privacy", "/patient-notice", "/consent-poster", "/app"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("the clinic app never opens without logging in", async ({ page, request }) => {
  const { auth, database } = await (await request.get("/api/health")).json();
  const ready = auth === "clerk" && database === "supabase";
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: ready ? "Log in to your clinic" : "Login isn't set up yet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Doctors" })).toHaveCount(0);
});
