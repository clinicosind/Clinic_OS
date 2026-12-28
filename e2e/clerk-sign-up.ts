import { randomUUID } from "node:crypto";
import { clerkSetup, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, type Page } from "@playwright/test";

/** Signs up a Clerk test person. "+clerk_test" addresses get no email and always use this code. */
const TEST_CODE = "424242";

export async function signUp(page: Page, email: string) {
  await page.goto("/sign-up");
  // CLERK_SECRET_KEY lets Clerk skip its bot check. It is read only from the environment and never printed.
  if (process.env.CLERK_SECRET_KEY) {
    await page.waitForFunction(() => Boolean((window as never as { Clerk?: { publishableKey?: string } }).Clerk?.publishableKey));
    const publishableKey = await page.evaluate(() => (window as never as { Clerk: { publishableKey: string } }).Clerk.publishableKey);
    await clerkSetup({ publishableKey });
    await setupClerkTestingToken({ page });
    await page.reload();
  }
  // Which boxes appear depends on the Clerk settings.
  await page.locator("input[name=emailAddress]").fill(email);
  for (const [name, value] of [["firstName", "Suresh"], ["lastName", "Test"], ["password", `Aa1-${randomUUID()}`]]) {
    const box = page.locator(`input[name=${name}]`);
    if (await box.isVisible()) await box.fill(value);
  }
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const code = page.getByRole("textbox", { name: /code/i }).first();
  await expect(code, "Clerk did not ask for the email code. Its bot check may have stopped the test: set CLERK_SECRET_KEY.").toBeVisible();
  await code.pressSequentially(TEST_CODE, { delay: 60 });
}
