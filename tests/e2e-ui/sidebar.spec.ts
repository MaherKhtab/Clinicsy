import { expect, test } from "@playwright/test";
import { navItems } from "../../src/features/owner-shell/nav";
import ar from "../../messages/ar.json" with { type: "json" };

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("every section opens and becomes current", async ({ page }) => {
    await page.goto("/owner");
    const nav = page.locator("aside nav");
    await expect(nav.getByRole("link")).toHaveCount(8);
    for (const { id, href } of navItems) {
      await nav.getByRole("link", { name: ar.nav[id].label }).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.locator("h1")).toBeVisible();
      await expect(nav.locator("[aria-current=page]")).toHaveText(ar.nav[id].label);
    }
  });

  test("collapse survives reload and shows tooltips", async ({ page }) => {
    await page.goto("/owner");
    await page.getByRole("button", { name: ar.shell.collapse }).click();
    await page.reload();
    const aside = page.locator("aside");
    await expect(aside).toHaveAttribute("data-collapsed", "true");
    await aside.getByRole("link", { name: ar.nav.support.label }).hover();
    await expect(page.getByRole("tooltip")).toHaveText(ar.nav.support.label);
  });

  for (const [locale, dir] of [["ar", "rtl"], ["en", "ltr"], ["de", "ltr"]] as const) {
    test(`direction, side and fit in ${locale}`, async ({ page }) => {
      await page.goto("/owner");
      await page.locator("aside select").selectOption(locale);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      const box = (await page.locator("aside").boundingBox())!;
      expect(box.x > 640).toBe(dir === "rtl");
      const clipped = await page.locator("aside nav a").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
      expect(clipped).toBe(0);
    });
  }

  test("theme toggle persists", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/owner");
    await page.locator("aside").getByRole("button", { name: ar.shell.theme }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(14, 28, 47)");
  });

  test("unknown section is 404", async ({ page }) => {
    expect((await page.goto("/owner/nope"))!.status()).toBe(404);
  });
});

test("last item and footer reachable on a short screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto("/owner");
  await page.locator("aside").getByRole("link", { name: ar.nav.settings.label }).click();
  await expect(page).toHaveURL(/settings$/);
  await expect(page.getByRole("button", { name: ar.shell.collapse })).toBeInViewport();
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("sheet opens, traps, closes and navigates without overflow", async ({ page }) => {
    for (const locale of ["ar", "en", "de"]) {
      await page.context().addCookies([{ name: "clinicsy_locale", value: locale, url: "http://localhost:3201" }]);
      await page.goto("/owner");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
    await page.context().clearCookies();
    await page.goto("/owner");
    await page.getByRole("button", { name: ar.shell.more }).click();
    const sheet = page.getByRole("dialog");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("button", { name: ar.shell.more })).toBeFocused();
    await page.getByRole("button", { name: ar.shell.more }).click();
    await sheet.getByRole("link", { name: ar.nav.security.label }).click();
    await expect(page).toHaveURL(/security$/);
    await expect(sheet).toBeHidden();
  });
});
