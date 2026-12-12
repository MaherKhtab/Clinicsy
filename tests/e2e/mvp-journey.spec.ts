import { expect, test, type Page } from "@playwright/test";

/**
 * Full MVP journey on a real browser + real server + real (embedded) Postgres:
 * owner signs up → onboarding (clinic, branch+hours, service, doctor, publish website) →
 * patient books on the public site without an account → appointment appears in the clinic calendar →
 * patient cancels via the secure link. Plus access-control checks.
 */
const uniq = Date.now().toString(36);
const owner = { name: "Dr. Owner", email: `owner-${uniq}@example.test`, password: "E2e-Password-123" };
const slug = `e2e-${uniq}`;

/** Next Monday (local, Europe/Berlin) at least 2 days ahead, as YYYY-MM-DD. */
function nextMonday(): string {
  const now = new Date();
  for (let i = 2; i < 10; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const [y, m, dd] = iso.split("-").map(Number) as [number, number, number];
    if (new Date(Date.UTC(y, m - 1, dd)).getUTCDay() === 1) return iso;
  }
  throw new Error("no monday");
}

async function setEnglish(page: Page) {
  await page.context().addCookies([{ name: "clinicsy_locale", value: "en", url: page.url() === "about:blank" ? "http://localhost:3100" : page.url() }]);
}

test.describe.configure({ mode: "serial" });

test("unauthenticated dashboard access redirects to login", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});

test("owner onboarding → public booking → calendar → patient cancels", async ({ page, browser }) => {
  await setEnglish(page);
  const cspViolations: string[] = [];
  const watchCsp = (p: Page) => p.on("console", (m) => { if (/Content Security Policy|Refused to (load|execute|apply)/i.test(m.text())) cspViolations.push(m.text()); });
  watchCsp(page);

  // --- sign up
  await page.goto("/signup");
  await page.getByLabel("Full name").fill(owner.name);
  await page.getByLabel("E-mail").fill(owner.email);
  await page.getByLabel("Password").fill(owner.password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding/);

  // --- confirm e-mail through the real path: worker delivers → dev mailbox → open link (P1-2)
  const cron = await page.request.post("/api/cron/notifications", { headers: { authorization: "Bearer e2e-cron" } });
  expect(cron.ok()).toBe(true);
  const mail = await (await page.request.get(`/api/dev/mailbox?to=${encodeURIComponent(owner.email)}`)).json();
  const link = String(mail.messages.at(-1)?.text ?? "").match(/https?:\/\/\S+\/verify-email\?token=[A-Za-z0-9_-]+/)?.[0];
  expect(link, "verification e-mail with link").toBeTruthy();
  const verifyUrl = new URL(link!);
  await page.goto(verifyUrl.pathname + verifyUrl.search);
  await expect(page.getByRole("heading", { level: 1, name: "E-mail confirmed" })).toBeVisible();
  await page.goto("/onboarding");

  // --- step 1: clinic
  await page.getByLabel("Name").fill("E2E Dental");
  await page.getByLabel("Web address").fill(slug);
  await page.getByLabel("Website language").selectOption("de"); // public site default language
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/app/${slug}/onboarding`));

  // --- step 2: branch with default Mon–Fri hours
  await expect(page.getByText("Step 2 of 5")).toBeVisible();
  await page.getByLabel("Address").fill("Hauptstr. 1");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // --- step 3: service
  await expect(page.getByText("Step 3 of 5")).toBeVisible();
  await page.getByLabel("Name").fill("Check-up");
  await page.getByLabel("Duration (min)").fill("30");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // --- step 4: doctor
  await expect(page.getByText("Step 4 of 5")).toBeVisible();
  await page.getByLabel("Name").fill("Dr. Sara");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // --- step 5: template + publish
  await expect(page.getByText("Step 5 of 5")).toBeVisible();
  await page.getByText("Dental clinic", { exact: true }).click();
  await page.getByRole("button", { name: "Finish setup", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/app/${slug}\\?welcome=1`));
  await expect(page.getByText("Your clinic is ready!")).toBeVisible();

  // --- public website (patient, separate context = no session), Arabic RTL rendering
  const patientCtx = await browser.newContext({ locale: "ar" });
  const patient = await patientCtx.newPage();
  watchCsp(patient);
  await patient.goto(`/site/${slug}`);
  await expect(patient.locator("div[dir]").first()).toBeVisible();
  await expect(patient.getByRole("heading", { level: 1 })).toBeVisible();

  // --- book
  await patient.goto(`/site/${slug}/book?lang=de`);
  await patient.locator('input[type="date"]').fill(nextMonday());
  const firstSlot = patient.locator('[role="radiogroup"] label').first();
  await expect(firstSlot).toBeVisible({ timeout: 30_000 });
  const bookedLabel = await firstSlot.innerText();
  await firstSlot.click();
  await patient.locator('input[name="fullName"]').fill("Maria Patientin");
  await patient.locator('input[name="email"]').fill(`maria-${uniq}@example.test`);
  await patient.locator('input[name="consent"]').check();
  await patient.getByRole("button", { name: "Termin buchen", exact: true }).click();
  await expect(patient.getByTestId("booking-confirmed")).toBeVisible({ timeout: 90_000 });
  const manageHref = await patient.getByTestId("manage-link").getAttribute("href");
  expect(manageHref).toMatch(/^\/manage\/[A-Za-z0-9_-]{43}$/);

  // --- the same slot can no longer be booked
  await patient.goto(`/site/${slug}/book?lang=de`);
  await patient.locator('input[type="date"]').fill(nextMonday());
  await expect(patient.locator('[role="radiogroup"] label').first()).toBeVisible({ timeout: 30_000 });
  const firstAfter = await patient.locator('[role="radiogroup"] label').first().innerText();
  expect(firstAfter).not.toBe(bookedLabel); // single doctor: the booked start time is gone

  // --- owner sees it in the calendar
  await page.goto(`/app/${slug}/appointments?from=${nextMonday()}&to=${nextMonday()}`);
  await expect(page.getByTestId("ap-list")).toContainText("Maria Patientin");
  // week calendar + search (P1-5); the search text stays out of the URL
  await page.goto(`/app/${slug}/appointments/calendar?view=week&date=${nextMonday()}`);
  await expect(page.getByTestId("ap-calendar")).toContainText("Maria Patientin");
  await page.goto(`/app/${slug}/appointments`);
  await page.getByTestId("ap-search").locator('input[name="q"]').fill("Patientin");
  await page.getByTestId("ap-search").locator("button:not([type])").click();
  await expect(page.getByTestId("ap-found")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("ap-list")).toContainText("Maria Patientin");
  expect(page.url()).not.toContain("Patientin");
  await page.getByTestId("ap-search").locator('input[name="q"]').fill("");
  await page.getByTestId("ap-search").locator("button:not([type])").click();

  // --- patient cancels via the link
  await patient.goto(manageHref!);
  await expect(patient.getByTestId("manage-status")).toHaveText("Bestätigt");
  patient.on("dialog", (d) => d.accept());
  await patient.getByRole("button", { name: "Termin stornieren", exact: true }).click();
  await expect(patient.getByText("Der Termin wurde storniert.").first()).toBeVisible();
  await patient.goto(manageHref!);
  await expect(patient.locator('[data-state="error"]')).toBeVisible(); // link revoked after cancellation

  await page.goto(`/app/${slug}/appointments?from=${nextMonday()}&to=${nextMonday()}&status=cancelled`);
  await expect(page.getByTestId("ap-list")).toContainText("Maria Patientin");
  await expect(page.getByTestId("ap-list")).toContainText("Cancelled");
  await patientCtx.close();
  expect(cspViolations, "no CSP violations during the whole journey").toEqual([]);
});

test("pages are served with a nonce-based CSP", async ({ request }) => {
  const res = await request.get("/login");
  const csp = res.headers()["content-security-policy"] ?? "";
  expect(csp).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  const html = await res.text();
  const nonce = csp.match(/nonce-([A-Za-z0-9+/=]+)/)![1];
  expect(html).toContain(`nonce="${nonce}"`);
});

test("another account cannot open this clinic's dashboard", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/signup");
  await page.locator('input[name="fullName"]').fill("Intruder");
  await page.locator('input[name="email"]').fill(`intruder-${uniq}@example.test`);
  await page.locator('input[name="password"]').fill("Intruder-pass-123");
  await page.locator('form:has(input[name="fullName"]) button[type="submit"]').click();
  await expect(page).toHaveURL(/\/onboarding/);
  const res = await page.goto(`/app/${slug}/patients`);
  expect(res?.status()).toBe(404);
  const api = await page.request.get(`/api/app/${slug}/slots?branchId=00000000-0000-0000-0000-000000000000&serviceId=00000000-0000-0000-0000-000000000000&date=2030-01-01`);
  expect(api.status()).toBe(404);
  await ctx.close();
});
