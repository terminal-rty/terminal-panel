import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadConfig } from "../lib/config.js";
import { createApp } from "../lib/app.js";

const SETUP_CODE = "setup-code-for-tests";
const TEST_PASSWORD = "correct-horse-battery";

test("responsive: no horizontal scroll at target widths", async (t) => {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch (e) {
    t.skip("Playwright not available: " + e.message);
    return;
  }
  try {
    if (!fs.existsSync(chromium.executablePath())) {
      t.skip("Playwright Chromium is not installed");
      return;
    }
  } catch (e) {
    t.skip("Playwright Chromium is not installed");
    return;
  }

  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "terminal-responsive-"));
  const config = loadConfig({
    dataDir,
    dbPath: ":memory:",
    port: 0,
    host: "127.0.0.1",
    setupToken: SETUP_CODE,
    env: { TERMINAL_MASTER_KEY: Buffer.alloc(32, 7).toString("base64"), TERMINAL_SETUP_TOKEN: SETUP_CODE, NODE_ENV: "test" },
  });
  const app = createApp(config);
  await new Promise((resolve) => app.server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => app.server.close(resolve));
    app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  // create owner account
  await fetch(base + "/api/auth/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "terminal" },
    body: JSON.stringify({ setupCode: SETUP_CODE, username: "owner", password: TEST_PASSWORD }),
  });

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (e) {
    t.skip("Could not launch Chromium: " + e.message);
    return;
  }
  t.after(async () => {
    if (browser) await browser.close();
  });

  const widths = [360, 390, 430, 768, 1440];
  const langs = ["fa", "en"];
  const pages = ["/login.html", "/"];
  const failures = [];

  for (const w of widths) {
    for (const lang of langs) {
      for (const pagePath of pages) {
        const context = await browser.newContext();
        await context.addInitScript((l) => {
          try { localStorage.setItem("terminal.lang", l); } catch (e) {}
        }, lang);

        // authenticate for panel page
        if (pagePath === "/") {
          const p = await context.newPage();
          await p.goto(base + "/login.html");
          await p.fill("#loginUsername", "owner");
          await p.fill("#loginPassword", TEST_PASSWORD);
          await p.click('button[type="submit"]');
          await p.waitForURL(base + "/");
          await p.close();
        }

        const page = await context.newPage();
        await page.setViewportSize({ width: w, height: 900 });
        await page.goto(base + pagePath);
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(500);

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));

        if (!(metrics.scrollWidth <= metrics.clientWidth)) {
          failures.push({ width: w, lang, page: pagePath, ...metrics });
        }

        await context.close();
      }
    }
  }

  assert.deepEqual(failures, [], "Horizontal scroll detected:\n" + JSON.stringify(failures, null, 2));
});