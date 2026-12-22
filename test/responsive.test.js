import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";

const TEST_KEY = Buffer.alloc(32, 15).toString("base64");
const SETUP_CODE = "setup-code-for-responsive-tests";

async function boot(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-responsive-test-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: TEST_KEY, TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test" },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  return { app, base };
}

async function loginAndSeed(page, base) {
  // Setup owner if first run.
  await page.goto(base + "/login.html");
  const needs = await page.evaluate(() => fetch("/api/setup/status").then((r) => r.json()));
  if (needs.needsSetup) {
    await page.evaluate(async (code) => {
      await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
        body: JSON.stringify({ setupCode: code, username: "owner", password: "correct-horse-battery" }),
      });
    }, SETUP_CODE);
  }
  await page.goto(base + "/login.html");
  await page.fill("#username", "owner");
  await page.fill("#password", "correct-horse-battery");
  await page.click("button[type=submit]");
  await page.waitForURL(base + "/");
}

async function measure(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
    bodyClient: document.body.clientWidth,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  }));
}

const widths = [360, 390, 430, 768, 1024, 1440];
const langs = ["fa", "en"];

test("panel has no horizontal scroll at common widths", { timeout: 120000 }, async (t) => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();

  const { base } = await boot(t);

  for (const w of widths) {
    for (const lang of langs) {
      await page.setViewportSize({ width: w, height: 800 });
      await loginAndSeed(page, base);
      await page.evaluate((l) => window.setLang && window.setLang(l), lang);
      await page.waitForTimeout(200);
      const m = await measure(page);
      assert.ok(!m.overflow, `dashboard overflow at ${w}px ${lang}: ${JSON.stringify(m)}`);
    }
  }
});

test("login page has no horizontal scroll at common widths", { timeout: 120000 }, async (t) => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();

  const { base } = await boot(t);

  for (const w of widths) {
    for (const lang of langs) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(base + "/login.html");
      await page.evaluate((l) => window.setLang && window.setLang(l), lang);
      await page.waitForTimeout(200);
      const m = await measure(page);
      assert.ok(!m.overflow, `login overflow at ${w}px ${lang}: ${JSON.stringify(m)}`);
    }
  }
});
