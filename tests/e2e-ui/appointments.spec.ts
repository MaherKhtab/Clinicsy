import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import ar from "../../messages/appt/ar.json" with { type: "json" };
import app from "../../messages/app/ar.json" with { type: "json" };

const W = "http://localhost:3204";
const as = (c: BrowserContext, clinic: string, extra: Record<string, string> = {}) => c.addCookies(Object.entries({ clinic, locale: "ar", ...extra }).map(([name, value]) => ({ name, value, url: "http://localhost:3201" })));
const found = (page: Page) => page.locator("#found");
const total = async (page: Page) => Number((await found(page).textContent())!.replace(/\D/g, ""));
const rows = (page: Page) => page.getByRole("table", { name: ar.table }).getByRole("rowheader");

test("search by name stays out of the url, and by reference finds one", async ({ page, context }) => {
  await as(context, "c3");
  await page.goto("/workspace/appointments?period=all");
  const all = await total(page);
  const box = page.getByRole("searchbox", { name: ar.search.label });
  await box.fill("anna");
  await box.press("Enter");
  await expect(page.getByText(/نتائج البحث عن/)).toBeVisible();
  expect(await total(page)).toBeLessThan(all);
  expect(page.url().toLowerCase()).not.toContain("anna");
  await page.reload();
  await expect(box).toHaveValue("anna");
  await box.fill("ap-00012");
  await page.getByRole("button", { name: ar.search.submit, exact: true }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("button", { name: ar.search.clear }).click();
  await expect.poll(() => total(page)).toBe(all);
});

test("period, range, filters and pages work and survive reload", async ({ page, context }) => {
  await as(context, "c3");
  await page.goto("/workspace/appointments");
  const today = await total(page);
  await page.getByRole("link", { name: ar.period.week, exact: true }).click();
  await expect(page).toHaveURL(/period=week/);
  await expect.poll(() => total(page)).toBeGreaterThan(today);
  await page.getByLabel(ar.filter.doctor).selectOption({ label: "د. مارا فوغت" });
  await expect(page).toHaveURL(/doctor=c3-d1/);
  await page.getByLabel(ar.filter.service).selectOption({ label: "فحص الشامات" });
  await expect(page).toHaveURL(/service=/);
  await page.getByRole("navigation", { name: ar.filter.status }).getByRole("link", { name: new RegExp(app.status.confirmed) }).click();
  await expect(page).toHaveURL(/status=confirmed/);
  const n = await total(page);
  await page.reload();
  expect(await total(page)).toBe(n);
  await page.getByRole("link", { name: ar.filter.reset }).click();
  await expect(page).not.toHaveURL(/doctor=/);
  await page.goto("/workspace/appointments?from=2026-12-01&to=2026-12-01");
  await expect(rows(page).first()).toBeVisible();
  await page.goto("/workspace/appointments?period=all&page=2");
  await expect(rows(page)).toHaveCount(15);
});

test("export is limited to managers and holds no personal data", async ({ page, context }) => {
  await as(context, "c3");
  await page.goto("/workspace/appointments?period=all");
  await page.getByRole("button", { name: ar.export.open, exact: true }).click();
  await expect(page.getByText(ar.export.safe)).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: ar.export.submit }).click()]);
  const csv = readFileSync(await download.path(), "utf8");
  expect(csv.trim().split("\r\n").length).toBeLessThanOrEqual(501);
  expect(csv).not.toContain("Anna");
  expect((await page.request.post("/workspace/appointments/export", { form: { clinicId: "c6" } })).status()).toBe(403);
  await as(context, "c6");
  await page.goto("/workspace/appointments");
  await expect(page.getByRole("button", { name: ar.export.open, exact: true })).toHaveCount(0);
  expect((await page.request.post("/workspace/appointments/export", { form: { clinicId: "c6" } })).status()).toBe(403);
  expect((await page.request.post("/workspace/appointments/export", { form: { clinicId: "c3" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
});

test("calendar shows leave, holiday, clock change, and opens an appointment", async ({ page, context }) => {
  await as(context, "c3");
  await page.goto("/workspace/appointments/calendar?date=2026-12-08");
  await expect(page.getByText(ar.cal.leave, { exact: true })).toBeVisible();
  await page.goto("/workspace/appointments/calendar?date=2026-12-25");
  await expect(page.getByText(ar.cal.holiday, { exact: true }).first()).toBeVisible();
  await page.goto("/workspace/appointments/calendar?view=week&date=2027-03-28");
  await expect(page.getByText(/تُقدَّم الساعة/)).toBeVisible();
  await page.goto("/workspace/appointments/calendar?view=month&date=2026-10-10");
  await expect(page.getByText(/تُؤخَّر الساعة/)).toBeVisible();
  await page.goto("/workspace/appointments/calendar?view=week&doctor=c3-d1");
  await expect(page.getByRole("region", { name: app.cal.scroll }).getByRole("list")).toHaveCount(7);
  await page.goto("/workspace/appointments/calendar");
  await page.getByRole("region", { name: app.cal.scroll }).getByRole("listitem").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/workspace\/appointments\/c3-a\d+$/);
});

async function fill(page: Page, patient = "ليلى") {
  await page.getByLabel(ar.form.service, { exact: true }).selectOption({ index: 1 });
  await page.getByLabel(ar.form.doctor, { exact: true }).selectOption({ index: 1 });
  await page.getByRole("searchbox", { name: ar.form.find }).fill(patient);
  await page.getByRole("button", { name: /حداد/ }).click();
}
const slots = (page: Page) => page.getByRole("group", { name: ar.slots.label }).getByRole("radio");

test("creates, then reschedules, reminds and cancels with a reason", async ({ page, context }) => {
  await as(context, "c6");
  await page.goto(`${W}/workspace/appointments/new?day=2026-12-02`);
  await page.getByRole("button", { name: ar.form.submit }).click();
  for (const e of ["serviceId", "doctorId", "time", "patientId"] as const) await expect(page.getByText(ar.errors[e])).toBeVisible();
  await fill(page);
  await slots(page).first().check({ force: true });
  await page.getByRole("radio", { name: ar.form.hold120 }).check({ force: true });
  await page.getByLabel(ar.form.note).fill("يحتاج كرسيًا متحركًا");
  await page.getByRole("button", { name: ar.form.submit }).click();
  await expect(page.getByText(ar.detail.createdOk)).toBeVisible();
  await expect(page.locator("main")).toContainText("يحتاج كرسيًا متحركًا");
  await expect(page.locator("main")).toContainText("Europe/Berlin (UTC+1)");
  await expect(page.getByText(ar.detail.noMessages)).toBeVisible();
  expect(await page.title()).not.toContain("ليلى");

  const log = page.getByRole("region", { name: ar.detail.log }).getByRole("listitem");
  await page.getByRole("button", { name: ar.act.confirmed }).click();
  await expect(page.getByText(ar.act.done.confirmed)).toBeVisible();
  await expect(log).toHaveCount(3);
  await page.getByRole("button", { name: ar.act.move }).click();
  await slots(page).last().check({ force: true });
  await page.getByRole("button", { name: ar.act.doMove }).click();
  await expect(page.getByText(ar.act.done.move)).toBeVisible();
  await page.getByRole("button", { name: ar.act.message }).click();
  await expect(page.getByText(ar.act.done.message)).toBeVisible();
  await expect(page.getByText(ar.detail.noticeBlock.limit)).toBeVisible();
  await expect(page.getByRole("button", { name: ar.act.message })).toBeDisabled();
  await page.getByRole("button", { name: ar.act.cancelled, exact: true }).click();
  await page.getByLabel(ar.act.reason).selectOption("other");
  await page.getByRole("button", { name: ar.act.doCancel }).click();
  await expect(page.getByText(ar.errors.reason)).toBeVisible();
  await page.getByLabel(ar.act.reasonNote).fill("سفر");
  await page.getByRole("button", { name: ar.act.doCancel }).click();
  await expect(page.getByText(ar.act.done.cancelled)).toBeVisible();
  await expect(page.getByRole("region", { name: ar.detail.cancelTitle })).toContainText("سفر");
  await expect(page.getByText(ar.detail.noActions)).toBeVisible();
});

test("two people choose the same time: the second is told and offered fresh times", async ({ browser }) => {
  const pages = await Promise.all([0, 1].map(async () => {
    const c = await browser.newContext();
    await as(c, "c6");
    const page = await c.newPage();
    await page.goto(`${W}/workspace/appointments/new?day=2026-12-09`);
    await fill(page);
    await slots(page).first().check({ force: true });
    return page;
  }));
  const time = await slots(pages[0]!).first().inputValue();
  await Promise.all(pages.map((p) => p.getByRole("button", { name: ar.form.submit }).click()));
  const ok = () => Promise.all(pages.map((p) => p.getByText(ar.detail.createdOk).isVisible()));
  const taken = () => Promise.all(pages.map((p) => p.getByText(ar.errors.taken).isVisible()));
  await expect.poll(async () => [(await ok()).filter(Boolean).length, (await taken()).filter(Boolean).length]).toEqual([1, 1]);
  const loser = pages[(await taken()).indexOf(true)]!;
  await expect(slots(loser).first()).toBeAttached();
  expect(await slots(loser).evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).not.toContain(time);
});

test("a stale page cannot overwrite a newer change", async ({ page, context }) => {
  await as(context, "c6");
  await page.goto(`${W}/workspace/appointments?period=month&status=pending`);
  const href = await rows(page).nth(3).getByRole("link").getAttribute("href");
  const other = await context.newPage();
  await Promise.all([page.goto(W + href), other.goto(W + href)]);
  await other.getByRole("button", { name: ar.act.confirmed }).click();
  await expect(other.getByText(ar.act.done.confirmed)).toBeVisible();
  await page.getByRole("button", { name: ar.act.confirmed }).click();
  await expect(page.getByText(ar.errors.stale)).toBeVisible();
});

test("a doctor sees only own appointments and cannot book; foreign ones are not found", async ({ page, context }) => {
  await as(context, "c8");
  await page.goto("/workspace/appointments?period=all");
  await expect(page.getByRole("link", { name: ar.new, exact: true })).toHaveCount(0);
  await page.goto("/workspace/appointments/new");
  await expect(page.getByText(ar.form.denied)).toBeVisible();
  await page.goto("/workspace/appointments/c3-a1");
  await expect(page.getByRole("heading", { name: ar.notFound.title })).toBeVisible();
});

for (const width of [320, 402, 800, 1440])
  for (const locale of ["ar", "en", "de"])
    test(`no sideways overflow at ${width} in ${locale}`, async ({ page, context }) => {
      await as(context, "c3", { locale });
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["?period=week", "/calendar", "/calendar?view=week&doctor=c3-d1", "/calendar?view=month", "/new?day=2026-12-02&doctor=c3-d1", "/c3-a300"]) {
        await page.goto(`/workspace/appointments${path}`);
        await expect(page.locator("main h1")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
        // حارس الترجمة: مفتاح ناقص يظهر كنص مثل appt.form.title
        await expect(page.locator("main")).not.toContainText(/\b(appt|app)\.[a-z]+\./);
      }
    });

test("details: every blueprint item is on the page, reached from the list, a row, and the sidebar", async ({ page, context }) => {
  await as(context, "c3");
  await page.goto("/workspace/appointments?period=week&status=confirmed");
  await page.getByText(ar.details, { exact: true }).nth(1).click();
  await expect(page).toHaveURL(/\/c3-a\d+$/);
  await page.goBack();
  await expect(rows(page).first()).toBeVisible();
  await page.getByRole("table", { name: ar.table }).getByRole("row").nth(2).getByRole("cell").nth(1).click({ force: true });
  await expect(page).toHaveURL(/\/c3-a\d+$/);
  await page.goto("/workspace/appointments");
  await page.getByRole("link", { name: app.subs.appointments.details }).click();
  await expect(page).toHaveURL(/\/c3-a\d+$/);
  const main = page.locator("main");
  for (const label of [ar.detail.ref, ar.detail.patient, ar.detail.doctor, ar.detail.service, ar.detail.time, ar.detail.zone]) await expect(main.locator("dt").getByText(label, { exact: true })).toBeVisible();
  for (const title of [ar.state, ar.detail.facts, ar.detail.log, ar.detail.actions, ar.detail.notice, ar.detail.payment]) await expect(main.getByRole("region", { name: title, exact: true })).toBeVisible();
  const track = main.getByRole("region", { name: ar.state, exact: true }).getByRole("listitem");
  await expect(track).toHaveCount(5);
  for (const s of ["pending", "confirmed", "completed", "cancelled", "no_show"]) await expect(track.getByText(s, { exact: true })).toBeVisible();
  await expect(main.locator("[aria-current=step]")).toHaveCount(1);
  for (const b of [ar.act.move, ar.act.cancelled]) await expect(main.getByRole("button", { name: b, exact: true })).toBeEnabled();
});
