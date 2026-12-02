import { expect, test } from "@playwright/test";
import ar from "../../messages/overview/ar.json" with { type: "json" };

const titles = [ar.clinics, ar.invoices, ar.alerts, ar.growth, ar.revenue, ar.latest, ar.plans, ar.activity].map((s) => s.title);
const empty = "http://localhost:3202/owner";
const failing = "http://localhost:3203/owner";

test("shows every section, the source, its date and currency", async ({ page }) => {
  await page.goto("/owner");
  for (const title of titles) await expect(page.getByRole("region", { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(ar.source.demo)).toBeVisible();
  const revenue = page.getByRole("region", { name: ar.revenue.title, exact: true });
  await expect(revenue).toContainText("€");
  await expect(revenue).toContainText("2026");
});

test("range changes the chart and refunds and survives reload", async ({ page }) => {
  await page.goto("/owner");
  const bars = page.getByRole("group", { name: ar.growth.chart }).getByRole("button");
  await expect(bars).toHaveCount(10);
  await page.getByRole("link", { name: ar.range["12m"] }).click();
  await expect(page).toHaveURL(/range=12m/);
  await expect(bars).toHaveCount(12);
  await expect(page.getByRole("region", { name: ar.revenue.title, exact: true })).toContainText("197");
  await page.reload();
  await expect(bars).toHaveCount(12);
  await page.goto("/owner?range=nonsense");
  await expect(bars).toHaveCount(10);
});

test("chart is readable with the keyboard and as a table", async ({ page }) => {
  await page.goto("/owner");
  const bars = page.getByRole("group", { name: ar.growth.chart }).getByRole("button");
  await bars.last().focus();
  await page.keyboard.press("ArrowRight");
  await expect(bars.nth(8)).toBeFocused();
  await page.getByText(ar.growth.table).click();
  await expect(page.getByRole("region", { name: ar.growth.title }).locator("tbody tr")).toHaveCount(10);
});

test("quick actions find and open a record", async ({ page }) => {
  for (const [label, query, url] of [
    [ar.quick.clinic, "الياسمين", "/owner/clinics/c2"],
    [ar.quick.subscription, "Elbe", "/owner/subscriptions/s3"],
    [ar.quick.ticket, "Domain", "/owner/support/t1"],
  ] as const) {
    await page.goto("/owner");
    await page.getByRole("button", { name: label }).click();
    const box = page.getByRole("searchbox");
    await expect(box).toBeFocused();
    await box.fill("zzzz");
    await expect(page.getByText(ar.quick.none)).toBeVisible();
    await box.fill(query);
    await page.getByRole("dialog").getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(page.locator("h1")).toBeVisible();
  }
});

test("every link on the page leads somewhere", async ({ page }) => {
  await page.goto("/owner");
  await expect(page.locator("#activity-title")).toBeVisible();
  const hrefs = await page.locator("main a").evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).href))]);
  expect(hrefs.length).toBeGreaterThan(10);
  for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
});

test("invoice keeps billing active in the sidebar", async ({ page }) => {
  await page.goto("/owner/invoices/i1");
  await expect(page.locator("aside [aria-current=page]")).toHaveAttribute("href", "/owner/plans");
});

test("no data: every section explains itself, no broken numbers", async ({ page }) => {
  await page.goto(empty);
  for (const s of [ar.clinics, ar.invoices, ar.alerts, ar.growth, ar.latest, ar.plans, ar.activity]) await expect(page.getByText(s.empty)).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/NaN|Infinity|undefined/);
});

test("source failure: message, retry, working sidebar", async ({ page }) => {
  await page.goto(failing);
  await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
  await page.getByRole("button", { name: ar.error.retry }).click();
  await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
  await expect(page.locator("aside nav a")).toHaveCount(8);
});

for (const locale of ["ar", "en", "de"]) {
  for (const width of [320, 768, 1024, 1280, 1680]) {
    test(`no sideways scroll in ${locale} at ${width}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "clinicsy_locale", value: locale, url: "http://localhost:3201" }]);
      for (const range of ["30d", "90d", "12m"]) {
        await page.goto(`/owner?range=${range}`);
        await expect(page.locator("#activity-title")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect(page.locator("main")).not.toContainText(/overview\.|MISSING/);
      }
      expect(errors).toEqual([]);
    });
  }
}
