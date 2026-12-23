import test from "node:test";
import assert from "node:assert/strict";
import { chromiumAvailable, startFixture, loginCookie } from "./helpers/ui-fixture.js";

const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1024, 1366, 1920];
const PAGES = ["login", "dashboard", "users", "inbounds", "settings"];

test("responsive: no horizontal scroll at target widths, both themes and languages", async (t) => {
  const availability = await chromiumAvailable();
  if (!availability.ok) {
    t.skip("Chromium unavailable: " + availability.reason);
    return;
  }
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());

  const fixture = await startFixture({ seed: true, backup: true });
  t.after(() => fixture.cleanup());
  const base = fixture.base;
  const cookie = await loginCookie(base);
  const failures = [];
  const errors = [];

  async function check(width, lang, theme, pageKey) {
    const context = await browser.newContext({ viewport: { width, height: 860 } });
    await context.addInitScript((cfg) => {
      try {
        localStorage.setItem("terminal.lang", cfg.lang);
        localStorage.setItem("terminal.theme", cfg.theme);
      } catch (e) { /* ignore */ }
    }, { lang, theme });
    await context.addCookies([cookie]);
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push({ width, lang, theme, pageKey, error: String(e) }));
    const path = pageKey === "login" ? "/login.html" : "/#/" + pageKey;
    await page.goto(base + path);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(250);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    if (!(metrics.scrollWidth <= metrics.clientWidth && metrics.bodyScroll <= metrics.clientWidth)) {
      failures.push({ width, lang, theme, page: pageKey, ...metrics });
    }
    // Dashboard must finish its initial load so cards and lists are measured with real content.
    if (pageKey === "dashboard") {
      await page.waitForSelector("#serverCards .server-card").catch(() => {});
      await page.waitForTimeout(150);
      const after = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      if (!(after.scrollWidth <= after.clientWidth)) failures.push({ width, lang, theme, page: "dashboard-loaded", ...after });
    }
    await context.close();
  }

  for (const width of WIDTHS) {
    for (const lang of ["fa", "en"]) {
      for (const pageKey of PAGES) {
        await check(width, lang, "dark", pageKey);
      }
      await check(width, lang, "light", "dashboard");
    }
  }

  assert.deepEqual(errors, [], "Page errors:\n" + JSON.stringify(errors.slice(0, 10), null, 2));
  assert.deepEqual(failures, [], "Horizontal scroll detected:\n" + JSON.stringify(failures, null, 2));
});
