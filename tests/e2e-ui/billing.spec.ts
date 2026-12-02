import { expect, test, type Page } from "@playwright/test";
import ar from "../../messages/billing/ar.json" with { type: "json" };
import clinics from "../../messages/clinics/ar.json" with { type: "json" };

const main = "http://localhost:3201";
const empty = "http://localhost:3202";
const failing = "http://localhost:3203";
const writable = "http://localhost:3204";
const sections = ["plans", "subscriptions", "invoices", "payments"] as const;
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.locator("h1")).toBeVisible();
};
const rows = (page: Page) => page.locator("table[role=table] tbody tr");
const main_ = (page: Page) => page.locator("main");

test("the four sections link to each other and keep billing active", async ({ page }) => {
  await page.goto(`${main}/owner/billing`);
  await expect(page).toHaveURL(/\/owner\/plans$/);
  for (const s of sections) {
    await page.getByRole("navigation", { name: ar.nav.label }).getByRole("link", { name: ar.nav[s] }).click();
    await expect(page).toHaveURL(new RegExp(`/owner/${s}$`));
    await expect(page.locator("h1")).toHaveText(ar.nav[s]);
    await expect(page.locator("aside [aria-current=page]")).toHaveAttribute("href", "/owner/plans");
  }
});

test("plans show every required property and the stopped plan", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ready(page, `${main}/owner/plans`);
  const table = page.locator("main table");
  for (const key of ["monthly", "yearly", "staff", "branches", "storage", "online", "reminders", "roles", "support", "domains", "status", "version", "updated"] as const)
    await expect(table.getByRole("rowheader", { name: ar.plans[key], exact: true })).toBeVisible();
  for (const text of ["49 €", "588 €", "199 €", "2,388 €"]) await expect(table).toContainText(text);
  await expect(table.getByText(ar.plans.stopped)).toHaveCount(1);
  await expect(page.getByText(ar.plans.history)).toBeVisible();
});

test("subscriptions: filters, detail, plan changes and failed attempts", async ({ page }) => {
  await ready(page, `${main}/owner/subscriptions`);
  await expect(rows(page)).toHaveCount(12);
  await page.locator("main [name=payment]").selectOption("late");
  await expect(rows(page)).toHaveCount(2);
  await page.reload();
  await page.getByRole("link", { name: "عيادة النور للعيون" }).click();
  await expect(page).toHaveURL(/subscriptions\/s9$/);
  await expect(page.locator("#attempts-title").locator("xpath=ancestor::section").locator("li")).toHaveCount(3);
  await expect(main_(page)).toContainText(ar.reason.insufficient_funds);
  await ready(page, `${main}/owner/subscriptions/s10`);
  await expect(main_(page)).toContainText(/Professional.*Multi-location/);
});

test("invoices: search by number, customer, reference; detail is complete", async ({ page }) => {
  await ready(page, `${main}/owner/invoices`);
  for (const q of ["CL-2026-0412", "pi_demo_i1_3"]) {
    await page.getByRole("searchbox").fill(q);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.locator("mark").first()).toHaveText(q);
  }
  await rows(page).getByRole("link").first().click();
  await expect(page).toHaveURL(/invoices\/i1$/);
  for (const title of [ar.invoices.details, ar.invoices.payments, ar.invoices.refunds, ar.invoices.log]) await expect(page.getByRole("heading", { name: title })).toBeVisible();
  for (const text of ["83.19", "15.81", "99.00"]) await expect(main_(page)).toContainText(text);
  await ready(page, `${main}/owner/invoices?status=refunded`);
  await expect(rows(page)).toHaveCount(3);
});

test("returning from the payment page is never shown as paid", async ({ page }) => {
  await ready(page, `${main}/owner/payments`);
  const box = page.getByRole("region", { name: ar.payments.waiting });
  await expect(box).toContainText(ar.payments.unchanged);
  await box.getByRole("link").click();
  await expect(page).toHaveURL(/invoices\/i4$/);
  await expect(main_(page)).toContainText(ar.tax.undetermined);
  await expect(main_(page)).not.toContainText(ar.paymentState.confirmed);
  await page.getByRole("link", { name: ar.invoices.subscription }).click();
  await expect(page).toHaveURL(/subscriptions\/s24$/);
  await expect(page.locator("main header dl")).toContainText("تجريبي");
  await expect(page.locator("main header dl")).not.toContainText("نشط");
  await ready(page, `${main}/owner/payments?state=awaiting`);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText(ar.payments.noProof);
});

test("success in the URL changes nothing", async ({ page }) => {
  for (const path of ["subscriptions/s24?success=1&session_id=cs_test", "invoices/i4?paid=true", "clinics/c24?created=0&success=1"]) {
    await ready(page, `${main}/owner/${path}`);
    await expect(main_(page)).not.toContainText(new RegExp(`^${ar.payment.paid}$`));
  }
  await ready(page, `${main}/owner/subscriptions?q=CLN-1024`);
  await expect(rows(page)).toContainText(ar.payment.awaiting);
});

test("an admin cancellation reaches the subscription with its reason", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/c20/state`);
  await page.getByRole("button", { name: clinics.state.cancel_subscription.button, exact: true }).click();
  const box = page.getByRole("alertdialog");
  await box.getByLabel(clinics.state.reasonLabel).fill("طلب مكتوب من العيادة");
  await box.locator("[name=confirm]").fill("CLN-1020");
  await box.getByRole("button", { name: clinics.state.cancel_subscription.button, exact: true }).click();
  await expect(box).toBeHidden();
  await ready(page, `${writable}/owner/subscriptions/s20`);
  await expect(main_(page)).toContainText("Demo Owner");
  await expect(main_(page)).toContainText("طلب مكتوب من العيادة");
});

test("every link leads somewhere, unknown records are 404", async ({ page }) => {
  for (const path of ["plans", "subscriptions", "invoices", "payments", "subscriptions/s9", "invoices/i1", "invoices/i4"]) {
    await ready(page, `${main}/owner/${path}`);
    if (sections.includes(path as never)) await expect(page.locator(path === "plans" ? "#versions-title" : "#results")).toBeVisible();
    const hrefs = await main_(page).locator("a").evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).href))]);
    expect(hrefs.length).toBeGreaterThan(1);
    for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
  }
  for (const path of ["subscriptions/x", "invoices/x", "payments/x", "plans/x", "invoices/i1/x"]) expect((await page.goto(`${main}/owner/${path}`))!.status(), path).toBe(404);
});

test("no data and source failure", async ({ page }) => {
  for (const s of ["subscriptions", "invoices", "payments"] as const) {
    await ready(page, `${empty}/owner/${s}`);
    await expect(page.getByText(ar[s].none)).toBeVisible();
  }
  await ready(page, `${empty}/owner/plans`);
  await expect(main_(page)).not.toContainText(/NaN|undefined/);
  for (const s of sections) {
    await page.goto(`${failing}/owner/${s}`);
    await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
  }
});

for (const locale of ["ar", "en", "de"]) {
  for (const width of [320, 390, 768, 1024, 1280, 1680]) {
    test(`billing fits in ${locale} at ${width}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "clinicsy_locale", value: locale, url: main }]);
      for (const path of ["plans", "subscriptions", "subscriptions?payment=late", "invoices", "invoices?status=refunded", "payments", "subscriptions/s9", "subscriptions/s24", "invoices/i1", "invoices/i4"]) {
        await ready(page, `${main}/owner/${path}`);
        if (!path.includes("/")) await expect(page.locator(path === "plans" ? "#versions-title" : "#results")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
        await expect(main_(page)).not.toContainText(/NaN|undefined|Invalid|billing\.|MISSING/);
        const bad = await main_(page).evaluate((m) => {
          const box = m.getBoundingClientRect();
          return [...m.querySelectorAll("td,th,dd,dt,p,h1,h2,h3,li,label,a")].filter((e) => {
            const r = e.getBoundingClientRect();
            return !e.closest(".sr-only, thead.sr-only") && e.getClientRects().length && (r.left < box.left - 1 || r.right > box.right + 1 || (e.matches("td,th,dd") && e.scrollWidth > e.clientWidth + 1));
          }).map((e) => e.tagName + ": " + e.textContent);
        });
        expect(bad, path).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }
}
