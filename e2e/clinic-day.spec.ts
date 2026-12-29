import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./clerk-sign-up";

// Everything this test saves carries this name, so it is easy to find and delete.
const run = new Date().toISOString().replace(/\D/g, "").slice(2, 14);
const clinic = `E2E test clinic ${run}`;
const doctor = "Suresh E2E";
const patient = "Mahesh E2E";
const reason = `E2E follow-up ${run}`;

const open = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).first().click();

async function fillBooking(page: Page, date: string) {
  const form = page.getByRole("dialog");
  // The only patient and the only doctor are already chosen.
  await form.getByLabel("Date (IST)").fill(date);
  await form.getByLabel("Start time (IST)").fill("10:00");
  return form;
}

test("a clinic's first day, from sign-up to sign-out", async ({ page, request }) => {
  const { auth, database } = await (await request.get("/api/health")).json();
  test.skip(auth !== "clerk" || database !== "supabase", "This site has no accounts yet: Clerk or Supabase is not set up.");
  // One week ahead, on the clinic's own calendar.
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(Date.now() + 7 * 86_400_000);

  await test.step("sign up and create a clinic", async () => {
    await signUp(page, `saarthi-e2e-${run}+clerk_test@example.com`);
    await expect(page.getByRole("heading", { level: 1, name: "Set up your clinic" })).toBeVisible({ timeout: 45_000 });
    await page.getByLabel("Clinic name").fill(clinic);
    await page.getByLabel("Yes, I see patients and sign notes").check();
    await page.getByRole("button", { name: "Create clinic" }).click();
    await expect(page.getByText(clinic).first()).toBeVisible();
    await expect(page.getByText("Doctor and owner").first()).toBeVisible();
  });

  const steps = page.getByRole("region", { name: "Set up your clinic" });
  await test.step("add a doctor", async () => {
    await steps.getByRole("button", { name: "Add a doctor" }).click();
    await page.getByLabel("Doctor name").fill(doctor);
    await page.getByRole("button", { name: "Save doctor" }).click();
    await expect(page.getByRole("heading", { name: doctor })).toBeVisible();
    // The owner said they are a doctor, which only they can change.
    await expect(page.getByLabel(/I am a doctor and I sign notes/)).toBeChecked();
  });

  await test.step("add a patient", async () => {
    await steps.getByRole("button", { name: "Add a patient" }).click();
    await expect(page.getByLabel(/reminders on WhatsApp/)).not.toBeChecked();
    await page.getByLabel("Full name").fill(patient);
    await page.getByLabel("Mobile number").fill("+91 98765 43210");
    await page.getByLabel("Age", { exact: true }).fill("34");
    await page.getByLabel("They heard the notice and agree to the clinic keeping this record").check();
    await page.getByRole("button", { name: "Save patient record" }).click();
    await expect(page.getByRole("heading", { name: patient })).toBeVisible();
  });

  await test.step("book a visit that needs approval", async () => {
    await steps.getByRole("button", { name: "Make a booking" }).click();
    // It opens on a free time, and points out a time outside the shift.
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("This time is free");
    const form = await fillBooking(page, date);
    await form.getByLabel("Start time (IST)").fill("17:00");
    await expect(form.getByRole("status")).toContainText("outside");
    await form.getByLabel("Start time (IST)").fill("10:00");
    await expect(form.getByRole("status")).toContainText("This time is free");
    await form.getByRole("combobox", { name: /Booking workflow/ }).selectOption("REVIEW_REQUESTED");
    await form.getByRole("button", { name: "Create approval hold" }).click();
    await expect(form).toBeHidden();
    await expect(steps).toHaveCount(0);
  });

  await test.step("the same time can't be booked twice", async () => {
    await open(page, "Approvals");
    await page.getByRole("button", { name: "+ New hold request" }).click();
    const form = await fillBooking(page, date);
    await expect(form.getByRole("alert")).toContainText(/Next free slots/);
    await expect(form.getByRole("button", { name: "Create approval hold" })).toBeDisabled();
    await form.getByRole("button", { name: "Cancel" }).click();
  });

  await test.step("approve it", async () => {
    await page.getByRole("button", { name: "Approve & confirm" }).click();
    await page.getByRole("button", { name: /^Approved/ }).click();
    await expect(page.getByRole("heading", { name: patient })).toBeVisible();
  });

  await test.step("write and sign a note", async () => {
    await open(page, "Consultations");
    await page.getByLabel("Chief complaint & history").fill("E2E test note. Itchy rash for three days.");
    await page.getByLabel("Working diagnosis").fill("Contact dermatitis");
    await page.getByRole("button", { name: "+7 days" }).click();
    await page.getByLabel("Follow-up care reason").fill(reason);
    await page.getByRole("button", { name: "Approve, sign & schedule follow-up" }).click();
    await expect(page.getByText(/Signed by/).first()).toBeVisible();
  });

  await test.step("make a bill and take the payment", async () => {
    await open(page, "Billing");
    await page.getByRole("button", { name: "+ New bill" }).click();
    await page.getByLabel("Treatment or item").fill("Consultation");
    await page.getByLabel("Amount (₹)").fill("500");
    await page.getByRole("button", { name: "Save bill" }).click();
    await page.getByRole("button", { name: "Cash", exact: true }).click();
    await expect(page.getByRole("dialog").getByText(/Paid · Cash/)).toBeVisible();
    await page.getByRole("button", { name: "Close modal" }).click();
  });

  await test.step("everything is still there after a reload", async () => {
    await page.reload();
    await open(page, "Follow-ups");
    await expect(page.getByText(reason)).toBeVisible();
    await open(page, "Approvals");
    await page.getByRole("button", { name: /^Approved/ }).click();
    await expect(page.getByRole("heading", { name: patient })).toBeVisible();
    await open(page, "Consultations");
    await expect(page.getByText(/Signed by/).first()).toBeVisible();
  });

  await test.step("sign out, and the clinic is closed", async () => {
    await page.getByTitle("Sign out").first().click();
    await expect(page.getByRole("heading", { level: 1, name: /Finish the clinic day/ })).toBeVisible();
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "Log in to your clinic" })).toBeVisible();
    await expect(page.getByText(clinic)).toHaveCount(0);
  });
});
