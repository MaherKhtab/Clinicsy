import { expect, test, type Page } from "@playwright/test";
import ar from "../../messages/app/ar.json" with { type: "json" };

const open = async (page: Page, name: string) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: ar.choose.open.replace("{name}", name) }).click();
  await expect(page).toHaveURL(/\/workspace\/dashboard$/);
};
const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("owner sees the seven sections; other roles see only theirs", async ({ page }) => {
  await open(page, "مركز إلبه للجلدية");
  await expect(page.getByRole("list", { name: ar.cards.label }).getByRole("link")).toHaveCount(6);
  for (const s of [ar.upcoming, ar.cal, ar.act, ar.alerts, ar.stats]) await expect(region(page, s.title)).toBeVisible();
  await expect(region(page, ar.stats.title)).toContainText(ar.stats.services);

  await open(page, "عيادة الشفاء");
  await expect(page.locator("main header").getByRole("link", { name: ar.create.open })).toBeVisible();
  for (const s of [ar.alerts, ar.stats]) await expect(region(page, s.title)).toHaveCount(0);

  await open(page, "عيادة الياسمين");
  await expect(region(page, ar.stats.title)).toContainText(ar.stats.upgrade);

  await open(page, "عيادة زونينفيغ للأطفال");
  await expect(page.locator("main header").getByRole("link", { name: ar.create.open })).toHaveCount(0);
  await expect(region(page, ar.upcoming.title).getByRole("button")).toHaveCount(0);
});

test("without a chosen clinic, or with a foreign one, the dashboard asks", async ({ page, context }) => {
  await page.goto("/workspace/dashboard");
  await expect(page).toHaveURL(/\/workspace$/);
  await context.addCookies([{ name: "clinic", value: "c1", url: page.url() }]);
  await page.goto("/workspace/dashboard");
  await expect(page).toHaveURL(/\/workspace$/);
});

test("calendar views and filters live in the url", async ({ page }) => {
  await open(page, "مركز إلبه للجلدية");
  const cal = region(page, ar.cal.title);
  await cal.getByRole("link", { name: ar.cal.week, exact: true }).click();
  await expect(cal.getByRole("columnheader")).toHaveCount(8);
  await cal.getByLabel(ar.cal.branch).selectOption({ label: "هامبورغ ألتونا" });
  await expect(cal.getByRole("rowheader")).toHaveCount(2);
  await cal.getByRole("link", { name: ar.cal.month, exact: true }).click();
  await expect(page).toHaveURL(/view=month/);
  await expect(page).toHaveURL(/branch=c3-b1/);
  await page.reload();
  await expect(cal.getByLabel(ar.cal.branch)).toHaveValue("c3-b1");
  await cal.getByRole("listitem").filter({ has: page.locator("[aria-current=date]") }).getByRole("link").click();
  await expect(cal.getByRole("list", { name: "د. عمر خليل" })).toBeVisible();
});

test("every link leads somewhere, notices open, clinic can be switched", async ({ page }) => {
  await open(page, "مركز إلبه للجلدية");
  await expect(region(page, ar.stats.title)).toBeVisible();
  const hrefs = await page.locator("a[href^='/workspace']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!.split(/[?#]/)[0]))]);
  expect(hrefs.length).toBeGreaterThanOrEqual(50);
  for (const href of hrefs) expect((await page.request.get(href!)).status(), href).toBe(200);
  await page.getByRole("button", { name: /تنبيهات تحتاج انتباهك/ }).click();
  await expect(page.getByRole("dialog").getByRole("link")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: new RegExp(ar.top.switch) }).click();
  await page.getByRole("menuitem", { name: /عيادة الياسمين/ }).click();
  await expect(page.locator("main header")).toContainText("عيادة الياسمين");
});

for (const width of [320, 390, 768, 1024, 1440])
  for (const locale of ["ar", "de"])
    test(`no sideways overflow at ${width} in ${locale}`, async ({ page, context }) => {
      await context.addCookies(([["clinicsy_locale", locale], ["clinic", "c3"]] as const).map(([name, value]) => ({ name, value, url: "http://localhost:3201" })));
      await page.setViewportSize({ width, height: 900 });
      for (const view of ["day", "week", "month"]) {
        await page.goto(`/workspace/dashboard?view=${view}`);
        await expect(page.locator("#calendar")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      }
    });

test("shows a retry screen when data fails", async ({ page }) => {
  await page.goto("http://localhost:3203/workspace");
  await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
});

for (const [locale, dir, clinic, service] of [["ar", "rtl", "مركز إلبه للجلدية", "فحص سرطان الجلد"], ["en", "ltr", "Elbe Skin Center", "Skin cancer screening"], ["de", "ltr", "Hautzentrum Elbe", "Hautkrebsvorsorge"]] as const)
  test(`${locale}: one click switches interface and clinic content`, async ({ page, context }) => {
    await context.addCookies(([["clinicsy_locale", locale === "ar" ? "de" : "ar"], ["clinic", "c3"]] as const).map(([name, value]) => ({ name, value, url: "http://localhost:3201" })));
    await page.goto("/workspace/dashboard");
    await page.locator(`button[lang=${locale}]`).first().click();
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("main header")).toContainText(clinic);
    await expect(page.locator("#upcoming")).toContainText(service);
  });

for (const width of [402, 800, 1440])
  test(`sidebar has the 11 sections and their subsections at ${width}`, async ({ page, context }) => {
    await context.addCookies([{ name: "clinic", value: "c3", url: "http://localhost:3201" }]);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/workspace/dashboard");
    if (width < 768) await page.getByRole("button", { name: ar.nav.label }).click();
    const nav = page.getByRole("navigation", { name: ar.nav.label });
    await expect(nav.getByRole("button", { expanded: true })).toHaveCount(1);
    await expect(nav.getByRole("button")).toHaveCount(11);
    await expect(nav.getByRole("link", { name: ar.subs.dashboard.calendar })).toBeVisible();
    await nav.getByRole("button", { name: ar.nav.subsOf.replace("{name}", ar.nav.services) }).click();
    await nav.getByRole("link", { name: ar.subs.services.categories }).click();
    await expect(page).toHaveURL(/\/workspace\/services\/categories$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(ar.subs.services.categories);
  });
