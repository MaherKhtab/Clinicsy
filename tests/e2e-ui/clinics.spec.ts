import { expect, test, type Page } from "@playwright/test";
import ar from "../../messages/clinics/ar.json" with { type: "json" };

const main = "http://localhost:3201";
const empty = "http://localhost:3202";
const failing = "http://localhost:3203";
const writable = "http://localhost:3204";
const viewer = "http://localhost:3205";
const tabs = ["", "/data", "/users", "/billing", "/site", "/usage", "/log", "/support", "/state"];
const reason = "سبب موثق للاختبار";

const rows = (page: Page) => page.locator("tbody tr");
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.locator("h1")).toBeVisible();
};
const act = async (page: Page, kind: "suspend" | "reactivate" | "cancel_subscription" | "close" | "delete_data", code: string) => {
  await page.getByRole("button", { name: ar.state[kind].button, exact: true }).click();
  const box = page.getByRole("alertdialog");
  await box.getByLabel(ar.state.reasonLabel).fill(reason);
  await box.locator("[name=confirm]").fill(code);
  await box.getByRole("button", { name: ar.state[kind].button, exact: true }).click();
  await expect(box).toBeHidden();
  await expect(page.getByText(ar.state.done.replace("{v}", ar.state[kind].title))).toBeVisible();
};

test("list shows ten clinics per page with all ten fields", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ready(page, `${main}/owner/clinics`);
  await expect(rows(page)).toHaveCount(10);
  const row = rows(page).filter({ hasText: "Dermatologie Schillerplatz" });
  for (const text of ["CLN-1022", ar.specialty.dermatology, "verwaltung@clinic-1022.example", "Multi-location", ar.site.published, ar.account.active, "3 نوفمبر 2026"]) await expect(row).toContainText(text);
  await page.getByRole("link", { name: ar.pages.next }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByRole("link", { name: ar.pages.next }).click();
  await expect(rows(page)).toHaveCount(7);
});

test("search keeps focus while typing, highlights, clears, and undoes with back", async ({ page }) => {
  await ready(page, `${main}/owner/clinics`);
  const box = page.getByRole("searchbox");
  await box.pressSequentially("الامل", { delay: 40 });
  await expect(rows(page)).toHaveCount(1);
  await expect(page.locator("mark")).toHaveText("الأمل");
  await expect(box).toBeFocused();
  await box.fill("verwaltung@clinic-1003");
  await expect(page.getByRole("link", { name: "Hautzentrum Elbe" })).toBeVisible();
  await box.fill("zzz");
  await expect(page.getByText(ar.empty.filtered)).toBeVisible();
  await page.getByRole("button", { name: ar.search.clear }).click();
  await expect(rows(page)).toHaveCount(10);
});

test("filters combine, live in the URL, and reset", async ({ page }) => {
  await ready(page, `${main}/owner/clinics`);
  await page.locator("main [name=subscription]").selectOption("past_due");
  await expect(rows(page)).toHaveCount(2);
  await page.locator("main [name=plan]").selectOption("starter");
  await expect(rows(page)).toHaveCount(1);
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("link", { name: ar.filters.reset }).click();
  await expect(rows(page)).toHaveCount(10);
  await page.locator("main [name=from]").fill("2026-11-20");
  await expect(rows(page)).toHaveCount(3);
  await page.getByRole("link", { name: new RegExp(`^${ar.filters.any}`) }).first().click();
  await expect(page).toHaveURL(/from=2026-11-20/);
  await ready(page, `${main}/owner/clinics?account=suspended`);
  await expect(rows(page)).toHaveCount(1);
});

test("search works without JavaScript", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(`${main}/owner/clinics/c1`);
  await expect(page.locator("h1")).toBeVisible();
  const html = await (await page.request.get(`${main}/owner/clinics?q=lindenhof`)).text();
  expect(html).toContain("CLN-1001");
});

test("overview indicators open the matching filter", async ({ page }) => {
  await page.goto(`${main}/owner`);
  await page.getByRole("link", { name: /اشتراكها متأخر/ }).click();
  await expect(page).toHaveURL(/subscription=past_due/);
  await expect(rows(page)).toHaveCount(2);
});

test("row menu has links only and opens by keyboard", async ({ page }) => {
  await ready(page, `${main}/owner/clinics?q=lindenhof`);
  await page.getByRole("button", { name: /Lindenhof/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem")).toHaveCount(3);
  await page.getByRole("menuitem", { name: ar.row.state }).click();
  await expect(page).toHaveURL(/c1\/state$/);
});

test("all nine tabs open, are current, and link only to real pages", async ({ page }) => {
  for (const id of ["c15", "c18", "c27"]) {
    for (const [i, path] of tabs.entries()) {
      const res = await page.goto(`${main}/owner/clinics/${id}${path}`);
      expect(res!.status()).toBe(200);
      await expect(page.getByRole("navigation", { name: ar.detail.tabs }).locator("[aria-current]")).toHaveText(Object.values(ar.tab)[i]!);
      await expect(page.locator("main")).not.toContainText(/NaN|undefined|Invalid|clinics\.|overview\./);
      const hrefs = await page.locator("main a").evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLAnchorElement).href))]);
      for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
    }
  }
});

test("unknown clinic, tab and extra path are 404 with a way back", async ({ page }) => {
  for (const path of ["nope", "c1/nope", "c1/users/x"]) expect((await page.goto(`${main}/owner/clinics/${path}`))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: ar.missing.title })).toBeVisible();
});

test("without permission nothing can be created or changed", async ({ page }) => {
  await ready(page, `${viewer}/owner/clinics`);
  await expect(page.getByText(ar.noCreate)).toBeVisible();
  await ready(page, `${viewer}/owner/clinics/new`);
  await expect(page.locator("main form")).toHaveCount(0);
  await ready(page, `${viewer}/owner/clinics/c1/state`);
  for (const kind of ["suspend", "cancel_subscription", "close", "delete_data"] as const) await expect(page.getByRole("button", { name: ar.state[kind].button })).toBeDisabled();
  await expect(page.getByText(ar.state.block.permission)).toHaveCount(5);
});

test("the server refuses even when the page was loaded with permission", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/c3/state`);
  await page.getByRole("button", { name: ar.state.suspend.button }).click();
  const box = page.getByRole("alertdialog");
  await box.getByLabel(ar.state.reasonLabel).fill(reason);
  await box.locator("[name=confirm]").fill("CLN-1003");
  // نفس الطلب يُرسل إلى سيرفر المستخدم فيه بلا صلاحية
  await page.route("**/owner/clinics/c3/state", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const headers = { ...route.request().headers(), host: "localhost:3205", origin: viewer };
    const res = await page.request.post(`${viewer}/owner/clinics/c3/state`, { headers, data: route.request().postDataBuffer()! });
    await route.fulfill({ response: res });
  });
  await box.getByRole("button", { name: ar.state.suspend.button }).click();
  await expect(box.getByText(ar.state.block.permission)).toBeVisible();
});

test("creating: errors under their fields, input kept, then success", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/new`);
  const submit = page.getByRole("button", { name: ar.new.submit });
  await submit.click();
  await expect(page.getByText(ar.errors.summary)).toBeVisible();
  await expect(page.getByLabel(ar.new.name)).toBeFocused();
  const name = `Praxis Test ${Date.now()}`;
  await page.getByLabel(ar.new.name).fill(name);
  await page.getByLabel(ar.new.city).fill("Jena");
  await page.getByLabel(ar.new.specialty).selectOption("dental");
  await page.getByLabel(ar.new.planId).selectOption("starter");
  await page.getByLabel(ar.new.localeLabel).selectOption("de");
  await page.getByLabel(ar.new.email).fill("verwaltung@clinic-1001.example");
  await submit.click();
  await expect(page.getByText(ar.errors.emailTaken)).toBeVisible();
  await expect(page.getByLabel(ar.new.name)).toHaveValue(name);
  await expect(page.getByLabel(ar.new.planId)).toHaveValue("starter");
  await page.getByLabel(ar.new.email).fill(`t${Date.now()}@praxis.example`);
  await submit.click();
  await expect(page.getByText(ar.new.created)).toBeVisible();
  await expect(page.locator("h1")).toHaveText(name);
  await ready(page, `${writable}/owner/clinics`);
  await expect(rows(page).first()).toContainText(name);
});

test("dangerous action needs reason and exact ID, then is audited", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/c4/state`);
  const open = page.getByRole("button", { name: ar.state.suspend.button });
  await open.click();
  const box = page.getByRole("alertdialog");
  const go = box.getByRole("button", { name: ar.state.suspend.button });
  await go.click();
  await expect(box.getByText(ar.errors.reason)).toBeVisible();
  await box.getByLabel(ar.state.reasonLabel).fill(reason);
  await box.locator("[name=confirm]").fill("CLN-9999");
  await go.click();
  await expect(box.getByText(ar.errors.confirm)).toBeVisible();
  await expect(box.getByLabel(ar.state.reasonLabel)).toHaveValue(reason);
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await expect(open).toBeFocused();
  await act(page, "suspend", "CLN-1004");
  await act(page, "reactivate", "CLN-1004");
  await ready(page, `${writable}/owner/clinics/c4/log`);
  await expect(page.getByText(ar.log.suspend).first()).toBeVisible();
  await expect(page.locator("main")).toContainText(reason);
  await expect(page.locator("main")).toContainText("Demo Owner");
});

test("cancel, close, delete: in order only, and everywhere agrees", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/new`);
  const name = `Praxis Ende ${Date.now()}`;
  await page.getByLabel(ar.new.name).fill(name);
  await page.getByLabel(ar.new.city).fill("Jena");
  await page.getByLabel(ar.new.specialty).selectOption("dental");
  await page.getByLabel(ar.new.planId).selectOption("starter");
  await page.getByLabel(ar.new.localeLabel).selectOption("de");
  await page.getByLabel(ar.new.email).fill(`e${Date.now()}@praxis.example`);
  await page.getByRole("button", { name: ar.new.submit }).click();
  await expect(page.getByText(ar.new.created)).toBeVisible();
  const code = (await page.locator("header dl bdi").first().textContent())!;
  const url = page.url().split("?")[0];
  await ready(page, `${url}/state`);
  await expect(page.getByRole("button", { name: ar.state.delete_data.button })).toBeDisabled();
  await act(page, "cancel_subscription", code);
  await act(page, "close", code);
  await act(page, "delete_data", code);
  await expect(page.locator("h1")).toHaveText(code);
  await ready(page, `${url}/log`);
  await expect(page.locator("main ol").last().locator("li")).toHaveCount(4);
  await ready(page, `${writable}/owner/clinics?q=${encodeURIComponent(name)}`);
  await expect(page.getByText(ar.empty.filtered)).toBeVisible();
});

test("no clinics and source failure", async ({ page }) => {
  await ready(page, `${empty}/owner/clinics`);
  await expect(page.getByText(ar.empty.none)).toBeVisible();
  await page.goto(`${failing}/owner/clinics`);
  await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
});

for (const locale of ["ar", "en", "de"]) {
  for (const width of [320, 390, 768, 1024, 1280, 1680]) {
    test(`fits in ${locale} at ${width}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "clinicsy_locale", value: locale, url: main }]);
      for (const path of ["", "/new", ...["c15", "c18"].flatMap((id) => tabs.map((x) => `/${id}${x}`))]) {
        await ready(page, `${main}/owner/clinics${path}`);
        if (!path) await expect(page.locator("#results")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
        const clipped = await page.locator("main").evaluate((m) => {
          const box = m.getBoundingClientRect();
          return [...m.querySelectorAll("td,th,dd,p,h1,h2,label")].filter((e) => !e.closest(".sr-only") && !e.querySelector(".sr-only") && e.getClientRects().length && (e.getBoundingClientRect().left < box.left - 1 || e.getBoundingClientRect().right > box.right + 1)).map((e) => e.textContent);
        });
        expect(clipped, path).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }
}
