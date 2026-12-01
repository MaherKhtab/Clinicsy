import { expect, test, type Locator, type Page } from "@playwright/test";
import ar from "../../messages/platform/ar.json" with { type: "json" };

const main = "http://localhost:3201";
const empty = "http://localhost:3202";
const failing = "http://localhost:3203";
const writable = "http://localhost:3204";
const viewer = "http://localhost:3205";
const reason = "سبب موثق للاختبار";
const lists = ["users", "users/recovery", "users/roles", "templates", "features", "feature-flags", "support", "support/replies", "security", "security/alerts", "security/access"];
const details = ["users/u0", "users/a1", "users/u65", "templates/t-klar", "templates/new", "support/t1", "settings", "settings/regional", "settings/maintenance", "settings/retention", "settings/backup", "settings/keys", "features?plan=multi_location"];
const M = (page: Page) => page.locator("main");
const rows = (page: Page) => page.locator("main table[role=table] tbody tr");
const ready = async (page: Page, url: string) => {
  await page.goto(url);
  await expect(page.locator("main h1")).toBeVisible();
};
const confirm = async (page: Page, trigger: Locator, act: keyof typeof ar.act, code?: string, fill?: (box: Locator) => Promise<void>) => {
  await trigger.click();
  const box = page.getByRole("alertdialog");
  await expect(box).toBeVisible();
  await fill?.(box);
  await box.locator("[name=reason]").fill(reason);
  if (code) await box.locator("[name=confirm]").fill(code);
  await box.getByRole("button", { name: ar.act[act].title, exact: true }).click();
  await expect(box).toBeHidden();
  await expect(page.locator("[data-notice]")).toHaveText(ar.act[act].done);
};

test.describe.configure({ mode: "default" });

test("users: one person, several memberships, search by clinic", async ({ page }) => {
  await ready(page, `${main}/owner/users`);
  await page.getByRole("searchbox").fill("الياسمين");
  await expect(rows(page).first()).toContainText("عيادة الياسمين");
  await page.getByRole("searchbox").fill("Zahnarztpraxis Lindenhof");
  const both = rows(page).filter({ hasText: "الياسمين" });
  await expect(both).toHaveCount(1);
  await both.getByRole("link").click();
  await expect(page).toHaveURL(/users\/u0$/);
  const box = page.getByRole("region", { name: ar.users.membershipTitle });
  await expect(box.locator("li")).toHaveCount(2);
  await page.locator("main").getByRole("link", { name: "Zahnarztpraxis Lindenhof" }).click();
  await expect(page).toHaveURL(/clinics\/c1\/users$/);
});

test("users: filters", async ({ page }) => {
  await ready(page, `${main}/owner/users?role=platform`);
  await expect(rows(page)).toHaveCount(3);
  await page.locator("main [name=role]").selectOption("");
  await page.locator("main [name=status]").selectOption("locked");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText(ar.users.locked);
});

test("roles matrix shows the project's fifteen permissions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ready(page, `${main}/owner/users/roles`);
  await expect(page.locator("main table tbody tr")).toHaveCount(15);
});

test("sessions: revoke one, then all; own session is protected", async ({ page }) => {
  await ready(page, `${writable}/owner/users/a1`);
  const box = page.getByRole("region", { name: ar.users.sessionsTitle });
  await expect(box.locator("li")).toHaveCount(2);
  await expect(box.getByText(ar.users.current)).toBeVisible();
  await confirm(page, box.getByRole("button"), "session_revoke");
  await expect(box.locator("li")).toHaveCount(1);
  await expect(page.getByRole("button", { name: ar.act.person_lock.title })).toBeDisabled();
});

test("locking needs the exact email, ends access, and can be undone", async ({ page }) => {
  await ready(page, `${writable}/owner/users/a3`);
  const lock = page.getByRole("button", { name: ar.act.person_lock.title });
  await lock.click();
  const box = page.getByRole("alertdialog");
  await box.locator("[name=reason]").fill(reason);
  await box.locator("[name=confirm]").fill("wrong@x.example");
  await box.getByRole("button", { name: ar.act.person_lock.title }).click();
  await expect(box.getByText(ar.errors.confirm)).toBeVisible();
  await expect(box.locator("[name=reason]")).toHaveValue(reason);
  await page.keyboard.press("Escape");
  await expect(lock).toBeFocused();
  await confirm(page, lock, "person_lock", "peter@clinicsy.example");
  await confirm(page, page.getByRole("button", { name: ar.act.person_unlock.title }), "person_unlock");
  await expect(lock).toBeVisible();
});

test("recovery: pending can be cancelled, expired cannot", async ({ page }) => {
  await ready(page, `${writable}/owner/users/recovery`);
  await expect(M(page).getByText(ar.recoveryStatus.expired)).toBeVisible();
  const go = M(page).getByRole("button", { name: new RegExp(ar.act.recovery_cancel.title) });
  await expect(go).toHaveCount(1);
  await confirm(page, go, "recovery_cancel");
  await expect(go).toHaveCount(0);
});

test("templates: add with live preview, contrast blocks publishing, image is stored", async ({ page }) => {
  await ready(page, `${writable}/owner/templates/new`);
  await page.getByRole("button", { name: ar.templates.saveDraft }).click();
  await expect(page.getByText(ar.errors.required)).toBeVisible();
  const name = `Test ${Date.now()}`;
  await page.locator("#t-name").fill(name);
  await page.locator("#t-ink").fill("#CCCCCC");
  await expect(page.getByText(ar.templates.low)).toBeVisible();
  await page.getByRole("button", { name: ar.templates.up.replace("{v}", ar.section.services) }).click();
  await page.getByRole("button", { name: ar.templates.remove.replace("{v}", ar.section.contact) }).click();
  await page.getByRole("combobox", { name: ar.templates.addSection }).selectOption("faq");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  await page.locator("#t-image").setInputFiles({ name: "bad.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByText(ar.errors.image)).toBeVisible();
  await page.locator("#t-image").setInputFiles({ name: "ok.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: ar.templates.saveDraft }).click();
  await expect(page).toHaveURL(/templates\/t-\d+$/);
  await expect(page.locator("main img")).toHaveAttribute("src", /^data:image\/png/);
  await ready(page, `${writable}/owner/templates`);
  const card = M(page).locator("li").filter({ has: page.getByRole("heading", { name }) });
  await expect(card).toContainText("الخدمات، الواجهة، الحجز، الأسئلة الشائعة");
  await card.getByRole("button", { name: new RegExp(ar.act.template_publish.title) }).click();
  const box = page.getByRole("alertdialog");
  await box.locator("[name=reason]").fill(reason);
  await box.getByRole("button", { name: ar.act.template_publish.title }).click();
  await expect(box.getByText(ar.block.contrast)).toBeVisible();
});

test("a plan feature changed here changes the plans page and the clinic's rights", async ({ page }) => {
  await ready(page, `${writable}/owner/clinics/c2/site`);
  await expect(M(page)).toContainText("غير متاح في خطة");
  await ready(page, `${writable}/owner/features?plan=starter`);
  const row = M(page).locator("li").filter({ has: page.getByRole("heading", { name: ar.feature.domains }) });
  await expect(row).toContainText(ar.features.denied);
  await confirm(page, row.getByRole("button"), "feature_set", undefined, (box) => box.locator("[name=value]").fill("1"));
  await expect(row).toContainText("حتى 1");
  await ready(page, `${writable}/owner/clinics/c2/site`);
  await expect(M(page)).not.toContainText("غير متاح في خطة");
});

test("a flag can be rolled out and switched off", async ({ page }) => {
  await ready(page, `${writable}/owner/feature-flags`);
  const row = M(page).locator("li").filter({ has: page.getByRole("heading", { name: ar.flags.waitlist }) });
  await confirm(page, row.getByRole("button"), "flag_set", undefined, async (box) => {
    await box.getByRole("switch").check();
    await box.locator("[name=percent]").fill("100");
  });
  await expect(row).toContainText("100%");
  await confirm(page, row.getByRole("button"), "flag_set", undefined, (box) => box.getByRole("switch").uncheck());
  await expect(row).toContainText(ar.common.off);
});

test("tickets: order, filter, update, reply from a template", async ({ page }) => {
  await ready(page, `${main}/owner/support`);
  await expect(rows(page)).toHaveCount(3);
  await page.locator("main [name=assignee]").selectOption("none");
  await expect(rows(page)).toHaveCount(2);
  await ready(page, `${writable}/owner/support/t2`);
  await page.locator("main select[name=priority]").selectOption("urgent");
  await page.locator("main select[name=assignee]").selectOption({ label: "Amal Support" });
  await page.getByRole("button", { name: ar.common.save }).click();
  await expect(page.locator("[data-notice]")).toHaveText(ar.common.saved);
  await page.locator("#insert").selectOption({ index: 2 });
  await expect(page.locator("#reply")).toHaveValue(/.{20}/);
  await page.getByRole("button", { name: ar.support.send }).click();
  await expect(page.locator("[data-notice]")).toHaveText(ar.support.sent);
  await expect(page.getByRole("region", { name: ar.support.conversation }).locator("li")).toHaveCount(2);
  await expect(page.locator("#reply")).toHaveValue("");
  await ready(page, `${writable}/owner/support`);
  await expect(rows(page).first()).toContainText(ar.priority.urgent);
});

test("reply templates: add, edit, archive", async ({ page }) => {
  await ready(page, `${writable}/owner/support/replies`);
  const form = page.getByRole("region", { name: ar.replies.add });
  await form.locator("[name=name]").fill("قالب اختبار");
  await form.locator("[name=body]").fill("نص الرد");
  await form.getByRole("button").click();
  const row = M(page).locator("li").filter({ has: page.getByRole("heading", { name: /قالب اختبار/ }) });
  await expect(row).toBeVisible();
  await expect(form.locator("[name=name]")).toHaveValue("");
  await row.locator("summary").click();
  await row.locator("[name=body]").fill("نص معدّل");
  await row.getByRole("button", { name: ar.common.save }).click();
  await expect(row.locator("p").first()).toHaveText("نص معدّل");
  await confirm(page, row.getByRole("button", { name: new RegExp(ar.act.reply_archive.title) }), "reply_archive");
  await expect(row).toHaveCount(0);
});

test("alerts are taken on and land in an intact log", async ({ page }) => {
  await ready(page, `${writable}/owner`);
  await page.getByRole("link", { name: /14 مهمة/ }).click();
  await expect(page).toHaveURL(/security\/alerts$/);
  await confirm(page, M(page).getByRole("button").first(), "alert_ack");
  await expect(M(page).getByText(/استلمه Demo Owner/)).toBeVisible();
  await ready(page, `${writable}/owner/security`);
  await expect(page.getByRole("heading", { name: ar.security.intact })).toBeVisible();
  await expect(rows(page).filter({ hasText: ar.kind.alert_ack })).toContainText(reason);
  await page.locator("main [name=area]").selectOption("clinics");
  await expect(rows(page).filter({ hasText: ar.kind.suspend }).first()).toBeVisible();
  await expect(rows(page).filter({ hasText: ar.kind.alert_ack })).toHaveCount(0);
  await expect(M(page).locator("table button, table input")).toHaveCount(0);
});

test("settings: validation keeps input, saving persists, time zone applies", async ({ page }) => {
  await ready(page, `${writable}/owner/settings`);
  await page.locator("main [name=replyTo]").fill("not-an-email");
  await page.getByRole("button", { name: ar.common.save }).click();
  await expect(page.getByText(ar.errors.email)).toBeVisible();
  await expect(page.locator("main [name=replyTo]")).toHaveValue("not-an-email");
  await page.locator("main [name=replyTo]").fill("team@clinicsy.example");
  await page.getByRole("button", { name: ar.common.save }).click();
  await expect(page.locator("[data-notice]")).toHaveText(ar.common.saved);
  await page.reload();
  await expect(page.locator("main [name=replyTo]")).toHaveValue("team@clinicsy.example");
  await ready(page, `${writable}/owner/settings/retention`);
  await page.locator("main [name=auditDays]").fill("30");
  await page.locator("main [name=reason]").fill(reason);
  await page.getByRole("button", { name: ar.common.save }).click();
  await expect(page.getByText(ar.errors.number)).toBeVisible();
  await ready(page, `${writable}/owner/settings/regional`);
  await page.locator("main [name=timeZone]").selectOption("UTC");
  await page.getByRole("button", { name: ar.common.save }).click();
  await expect(page.locator("[data-notice]")).toHaveText(ar.common.saved);
  await ready(page, `${writable}/owner/support/t1`);
  await expect(M(page)).toContainText("10:20");
});

test("backups and keys: exact code, failed copy, no secret on the page", async ({ page }) => {
  await ready(page, `${writable}/owner/settings/backup`);
  const copies = page.getByRole("region", { name: ar.settings.copies });
  await expect(copies.locator("li").filter({ hasText: "BK-202" }).getByRole("button")).toHaveCount(0);
  await confirm(page, copies.locator("li").first().getByRole("button"), "backup_restore", "BK-204");
  await expect(copies.locator("li").first()).toContainText("Demo Owner");
  await ready(page, `${writable}/owner/settings/keys`);
  await expect(M(page).locator("input")).toHaveCount(0);
  const row = M(page).locator("li").filter({ has: page.getByRole("heading", { name: new RegExp(ar.settings.storage) }) });
  await confirm(page, row.getByRole("button", { name: new RegExp(ar.act.key_rotate.title) }), "key_rotate");
  await confirm(page, row.getByRole("button", { name: new RegExp(ar.act.key_disable.title) }), "key_disable", "9be2");
  await expect(row).toContainText(ar.common.off);
});

test("without permission nothing can be submitted", async ({ page }) => {
  for (const path of [...lists, ...details]) {
    await ready(page, `${viewer}/owner/${path}`);
    for (const b of await M(page).locator("form:not([role=search]) button:not([type=button]), [aria-haspopup=dialog]").all()) await expect(b, path).toBeDisabled();
  }
});

test("the server refuses a forged request", async ({ page }) => {
  await ready(page, `${writable}/owner/support/t3`);
  await page.route("**/owner/support/t3", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const headers = { ...route.request().headers(), host: "localhost:3205", origin: viewer };
    await route.fulfill({ response: await page.request.post(`${viewer}/owner/support/t3`, { headers, data: route.request().postDataBuffer()! }) });
  });
  await page.locator("#reply").fill("رد بلا صلاحية");
  await page.getByRole("button", { name: ar.support.send }).click();
  await expect(M(page).getByText(ar.block.permission)).toBeVisible();
});

test("every link leads somewhere; unknown pages are 404 with the sidebar", async ({ page }) => {
  test.setTimeout(180_000);
  const seen = new Set<string>();
  for (const path of [...lists, ...details]) {
    await ready(page, `${main}/owner/${path}`);
    for (const href of await M(page).locator("a").evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href))) seen.add(href);
  }
  for (const href of seen) expect((await page.request.get(href)).status(), href).toBe(200);
  for (const path of ["nope", "users/nope", "templates/nope", "support/nope", "settings/nope", "settings/notifications", "security/nope", "features/x"]) expect((await page.goto(`${main}/owner/${path}`))!.status(), path).toBe(404);
  await expect(page.locator("aside nav a")).toHaveCount(8);
});

test("no clinics and source failure", async ({ page }) => {
  for (const path of lists) {
    await ready(page, `${empty}/owner/${path}`);
    await expect(M(page)).not.toContainText(/NaN|undefined|Invalid/);
    await page.goto(`${failing}/owner/${path}`);
    await expect(page.getByRole("heading", { name: ar.error.title })).toBeVisible();
  }
});

for (const locale of ["ar", "en", "de"]) {
  for (const width of [320, 390, 768, 1024, 1280, 1680]) {
    test(`platform fits in ${locale} at ${width}`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.setViewportSize({ width, height: 900 });
      await page.context().addCookies([{ name: "clinicsy_locale", value: locale, url: main }]);
      for (const path of [...lists, ...details]) {
        await ready(page, `${main}/owner/${path}`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
        await expect(M(page), path).not.toContainText(/NaN|undefined|Invalid|platform\.|MISSING/);
        const bad = await M(page).evaluate((m) => {
          const box = m.getBoundingClientRect();
          const cut = [...m.querySelectorAll("td,th,dd,dt,p,h1,h2,h3,li,label,a,button,legend")].filter((e) => {
            const r = e.getBoundingClientRect();
            return !e.closest(".sr-only, thead.sr-only") && e.getClientRects().length && (r.left < box.left - 1 || r.right > box.right + 1 || (e.matches("td,th,dd,button") && e.scrollWidth > e.clientWidth + 1));
          });
          const small = [...m.querySelectorAll("a,button,select,summary")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 24);
          return [...cut, ...small].map((e) => `${e.tagName}: ${e.textContent}`);
        });
        expect(bad, path).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }
}
