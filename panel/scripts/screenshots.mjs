import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startFixture, loginCookie, SETUP_CODE } from "../test/helpers/ui-fixture.js";

/**
 * Generate real screenshots of the TERMINAL panel with an isolated local fixture.
 * Uses fictional data only. Run from panel/:  node scripts/screenshots.mjs
 * Output folder: panel/preview/phase2/
 */
const outDir = path.resolve(import.meta.dirname, "..", "preview", "phase2");
fs.mkdirSync(outDir, { recursive: true });

const seeded = await startFixture({ seed: true, backup: true });
const fresh = await startFixture({ setup: false });
const browser = await chromium.launch({ headless: true });

async function openPage(base, options) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1366, height: 900 },
    colorScheme: "dark",
  });
  await context.addInitScript((cfg) => {
    try {
      localStorage.setItem("terminal.lang", cfg.lang);
      localStorage.setItem("terminal.theme", cfg.theme);
    } catch (e) { /* ignore */ }
  }, { lang: options.lang, theme: options.theme });
  if (options.auth !== false) await context.addCookies([await loginCookie(base)]);
  const page = await context.newPage();
  await page.goto(base + (options.path || "/"));
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  return { context, page };
}

async function shot(name, base, options) {
  const { context, page } = await openPage(base, options);
  if (options.before) await options.before(page);
  await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await page.waitForTimeout(200);
  const file = path.join(outDir, name);
  await page.screenshot({ path: file, fullPage: options.fullPage !== false });
  const stat = fs.statSync(file);
  console.log(name, Math.round(stat.size / 1024) + "KB");
  await context.close();
}

const desktop = { width: 1366, height: 900 };
const mobile = { width: 390, height: 844 };

// Auth screens
await shot("01-login-fa-dark-1366.png", seeded.base, { lang: "fa", theme: "dark", path: "/login.html", auth: false, viewport: desktop, fullPage: false });
await shot("02-setup-fa-dark-1366.png", fresh.base, { lang: "fa", theme: "dark", path: "/login.html", auth: false, viewport: desktop, fullPage: false });
await shot("03-login-en-light-1366.png", seeded.base, { lang: "en", theme: "light", path: "/login.html", auth: false, viewport: desktop, fullPage: false });

// Dashboard — dark, light, English
await shot("04-dashboard-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/dashboard", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#backupBody .facts"); await page.waitForSelector("#userStatsBody .bar-stack"); },
});
await shot("05-dashboard-fa-light-1366.png", seeded.base, {
  lang: "fa", theme: "light", path: "/#/dashboard", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#backupBody .facts"); await page.waitForSelector("#userStatsBody .bar-stack"); },
});
await shot("06-dashboard-en-dark-1366.png", seeded.base, {
  lang: "en", theme: "dark", path: "/#/dashboard", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#backupBody .facts"); await page.waitForSelector("#userStatsBody .bar-stack"); },
});

// Mobile dashboard and drawer at 390px
await shot("07-dashboard-fa-dark-390.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/dashboard", viewport: mobile,
  before: async (page) => { await page.waitForSelector("#backupBody .facts"); await page.waitForSelector("#userStatsBody .bar-stack"); },
});
await shot("08-drawer-fa-dark-390.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/dashboard", viewport: mobile, fullPage: false,
  before: async (page) => { await page.click("#menuBtn"); await page.waitForSelector("#sidebar.open"); await page.waitForTimeout(300); },
});

// Management pages (Persian, dark, desktop)
await shot("09-servers-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/servers", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#serversList .server-card"); },
});
await shot("10-inbounds-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/inbounds", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#inboundsList .inbound-card"); },
});
await shot("11-users-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/users", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#usersList .user-card"); },
});
await shot("12-settings-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/settings", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#settingsMeta .facts"); },
});
await shot("13-logs-fa-dark-1366.png", seeded.base, {
  lang: "fa", theme: "dark", path: "/#/logs", viewport: desktop,
  before: async (page) => { await page.waitForSelector("#auditBody tr"); },
});
await shot("14-users-fa-light-390.png", seeded.base, {
  lang: "fa", theme: "light", path: "/#/users", viewport: mobile,
  before: async (page) => { await page.waitForSelector("#usersList .user-card"); },
});

await browser.close();
await seeded.cleanup();
await fresh.cleanup();
console.log("Screenshots written to", outDir, "(setup code:", SETUP_CODE + ")");
