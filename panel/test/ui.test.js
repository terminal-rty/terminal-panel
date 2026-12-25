import test from "node:test";
import assert from "node:assert/strict";
import { chromiumAvailable, startFixture, loginCookie, OWNER, SETUP_CODE } from "./helpers/ui-fixture.js";

const PERSIAN_RE = /[\u0600-\u06FF]/;

async function launch() {
  const { chromium } = await import("playwright");
  return chromium.launch({ headless: true });
}

test("ui: login, setup, dashboard, navigation, mobile drawer, themes, languages, forms and states", async (t) => {
  const availability = await chromiumAvailable();
  if (!availability.ok) {
    t.skip("Chromium unavailable: " + availability.reason);
    return;
  }
  const browser = await launch();
  t.after(() => browser.close());

  const fixture = await startFixture({ seed: true, backup: true, auditBulk: 30 });
  t.after(() => fixture.cleanup());
  const base = fixture.base;
  const cookie = await loginCookie(base);

  async function newPage(opts = {}) {
    const context = await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 900 }, hasTouch: Boolean(opts.hasTouch) });
    if (opts.lang) await context.addInitScript((l) => { try { localStorage.setItem("terminal.lang", l); } catch (e) {} }, opts.lang);
    if (opts.theme) await context.addInitScript((th) => { try { localStorage.setItem("terminal.theme", th); } catch (e) {} }, opts.theme);
    if (opts.auth !== false) await context.addCookies([cookie]);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    return { context, page, errors };
  }

  await t.test("login screen: validation, password toggle, wrong password, success", async () => {
    const { context, page, errors } = await newPage({ auth: false });
    await page.goto(base + "/login.html");
    await page.waitForSelector("#loginBox:not([hidden])");
    assert.equal(await page.locator("#setupBox").isHidden(), true);

    // Empty submit: validation message + aria-invalid, no navigation.
    await page.click("#loginSubmit");
    await page.waitForSelector("#authMessage:not([hidden])");
    assert.equal(await page.getAttribute("#loginUsername", "aria-invalid"), "true");
    assert.match(await page.textContent("#authMessage"), /نام کاربری/);
    assert.equal(page.url().endsWith("/login.html"), true);

    // Password visibility toggle.
    assert.equal(await page.getAttribute("#loginPassword", "type"), "password");
    await page.click('[data-toggle-password="loginPassword"]');
    assert.equal(await page.getAttribute("#loginPassword", "type"), "text");
    assert.equal(await page.getAttribute('[data-toggle-password="loginPassword"]', "aria-pressed"), "true");
    await page.click('[data-toggle-password="loginPassword"]');
    assert.equal(await page.getAttribute("#loginPassword", "type"), "password");

    // Wrong password: safe error, stays on page.
    await page.fill("#loginUsername", OWNER.username);
    await page.fill("#loginPassword", "wrong-password-123");
    await page.click("#loginSubmit");
    await page.waitForFunction(() => {
      const el = document.getElementById("authMessage");
      return el && !el.hidden && el.classList.contains("error") && !el.textContent.includes("نام کاربری و رمز");
    });
    const errText = await page.textContent("#authMessage");
    assert.equal(PERSIAN_RE.test(errText), true);
    assert.equal(/stack|Error:|at /.test(errText), false);

    // Correct login.
    await page.fill("#loginPassword", OWNER.password);
    await Promise.all([page.waitForURL(base + "/"), page.click("#loginSubmit")]);
    await page.waitForSelector("#page-dashboard:not([hidden])");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("first-run setup: validation, rejected code, owner creation", async () => {
    const fresh = await startFixture({ setup: false });
    try {
      const { context, page, errors } = await newPage({ auth: false });
      await page.goto(fresh.base + "/login.html");
      await page.waitForSelector("#setupBox:not([hidden])");
      assert.equal(await page.locator("#loginBox").isHidden(), true);
      // Setup instructions are visible and translate to English.
      assert.match(await page.textContent("#setupBox"), /TERMINAL_SETUP_TOKEN/);
      await page.click("#langBtn");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      assert.equal((await page.locator("#setupBox .card-title").innerText()).trim(), "Initial Setup");
      const setupPersian = (await page.locator("#setupBox").innerText()).split("\n").filter((line) => PERSIAN_RE.test(line));
      assert.deepEqual(setupPersian, [], "Untranslated Persian text on setup screen:");
      await page.click("#langBtn");
      await page.waitForFunction(() => document.documentElement.lang === "fa");
      // Short password is rejected on the client.
      await page.fill("#setupCode", SETUP_CODE);
      await page.fill("#setupUsername", "owner");
      await page.fill("#setupPassword", "short");
      await page.click("#setupSubmit");
      await page.waitForSelector("#authMessage:not([hidden])");
      assert.match(await page.textContent("#authMessage"), /۱۰/);
      // Wrong setup code is rejected by the server.
      await page.fill("#setupCode", "wrong-setup-code");
      await page.fill("#setupPassword", OWNER.password);
      await page.click("#setupSubmit");
      await page.waitForFunction(() => {
        const el = document.getElementById("authMessage");
        return el && !el.hidden && el.classList.contains("error");
      });
      assert.match(await page.textContent("#authMessage"), /کد راه‌اندازی/);
      // Correct code creates the account and shows the login form.
      await page.fill("#setupCode", SETUP_CODE);
      await Promise.all([page.waitForSelector("#loginBox:not([hidden])"), page.click("#setupSubmit")]);
      assert.match(await page.textContent("#authMessage"), /حساب مدیر ساخته شد/);
      assert.equal(await page.locator("#setupBox").isHidden(), true);
      assert.deepEqual(errors, []);
      await context.close();
    } finally {
      await fresh.cleanup();
    }
  });

  await t.test("one-click setup: no code field, account creation enters the panel", async () => {
    const fresh = await startFixture({ setup: false, setupMode: "open" });
    try {
      const { context, page, errors } = await newPage({ auth: false });
      await page.goto(fresh.base + "/login.html");
      await page.waitForSelector("#setupBox:not([hidden])");
      assert.equal(await page.locator("#setupCodeField").isHidden(), true);
      assert.equal(await page.locator("#setupCode").isHidden(), true);
      assert.match(await page.textContent("#setupNotice"), /یک‌کلیک/);
      await page.click("#langBtn");
      await page.waitForFunction(() => document.documentElement.lang === "en");
      const setupPersian = (await page.locator("#setupBox").innerText()).split("\n").filter((line) => PERSIAN_RE.test(line));
      assert.deepEqual(setupPersian, [], "Untranslated Persian text on one-click setup screen:");
      await page.fill("#setupUsername", OWNER.username);
      await page.fill("#setupPassword", OWNER.password);
      await Promise.all([page.waitForURL(fresh.base + "/"), page.click("#setupSubmit")]);
      await page.waitForSelector("#page-dashboard:not([hidden])");
      assert.deepEqual(errors, []);
      await context.close();
    } finally {
      await fresh.cleanup();
    }
  });

  await t.test("dashboard: real data cards, storage, backup, no fabricated values", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/dashboard");
    await page.waitForSelector("#serverCards .server-card");
    // Stats come from the fixture: 2 servers, 2 inbounds, 6 users (4 created + 2 inbound defaults), logs > 0.
    assert.equal(await page.textContent("#statServers"), "۲");
    assert.equal(await page.textContent("#statInbounds"), "۲");
    assert.equal(await page.textContent("#statUsers"), "۶");
    assert.match(await page.textContent("#statLogs"), /[۰-۹]/);
    // Storage diagnostics rendered.
    await page.waitForSelector("#storageBadge:not([hidden])");
    assert.match(await page.textContent("#storageBody"), /متغیر محیطی/);
    // Backup and version from /api/meta.
    await page.waitForSelector("#backupBody .facts");
    assert.match(await page.textContent("#backupBody"), /v0\.1\.0/);
    assert.match(await page.textContent("#backupBody"), /terminal-backup-/);
    // User statistics from real users.
    await page.waitForSelector("#userStatsBody .bar-stack");
    assert.match(await page.textContent("#userStatsBody"), /مجموع کاربران/);
    // Host metrics are real numbers or an explicit unavailable state.
    const hostText = await page.textContent("#hostContent");
    assert.match(hostText, /%|—/);
    // Server status card lists fixture servers.
    assert.match(await page.textContent("#serverCards"), /Frankfurt Edge/);
    // Activity table has rows.
    assert.equal(await page.locator("#logsBody tr").count() > 0, true);
    // No warning banner for the environment-provided key.
    assert.equal(await page.locator("#dashWarnings .notice-danger").count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("navigation: pages, active indicator, breadcrumb and hash restore", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/");
    await page.waitForSelector("#page-dashboard:not([hidden])");
    const pages = [
      ["inbounds", "اینباندها"],
      ["users", "کاربران"],
      ["servers", "سرورها"],
      ["settings", "تنظیمات"],
      ["logs", "لاگ‌ها"],
      ["dashboard", "داشبورد"],
    ];
    for (const [key, label] of pages) {
      await page.click(`.nav-item[data-page="${key}"]`);
      await page.waitForSelector(`#page-${key}:not([hidden])`);
      assert.equal(await page.getAttribute(`.nav-item[data-page="${key}"]`, "aria-current"), "page");
      assert.equal(await page.textContent(`#page-${key} .crumb-current`), label);
      assert.equal(await page.evaluate(() => location.hash), "#/" + key);
    }
    // Reload restores the current page from the hash.
    await page.click('.nav-item[data-page="users"]');
    await page.waitForSelector("#page-users:not([hidden])");
    await page.reload();
    await page.waitForSelector("#page-users:not([hidden])");
    assert.equal(await page.getAttribute('.nav-item[data-page="users"]', "aria-current"), "page");
    // Manage servers button on dashboard navigates.
    await page.click('.nav-item[data-page="dashboard"]');
    await page.click("#page-dashboard [data-goto='servers']");
    await page.waitForSelector("#page-servers:not([hidden])");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("mobile drawer at 390px: open, focus, escape, nav closes", async () => {
    const { context, page, errors } = await newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.goto(base + "/");
    await page.waitForSelector("#page-dashboard:not([hidden])");
    assert.equal(await page.locator("#menuBtn").isVisible(), true);
    // Touch targets on coarse pointers are at least 44px.
    const menuBox = await page.locator("#menuBtn").boundingBox();
    assert.equal(menuBox.width >= 44 && menuBox.height >= 44, true, "menu button touch target too small: " + JSON.stringify(menuBox));
    assert.equal(await page.locator("#sidebar").isVisible(), false);
    await page.click("#menuBtn");
    await page.waitForSelector("#sidebar.open");
    assert.equal(await page.getAttribute("#menuBtn", "aria-expanded"), "true");
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => document.getElementById("sidebar").contains(document.activeElement)), true);
    // Escape closes and returns focus to the menu button.
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.getElementById("sidebar").classList.contains("open"));
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "menuBtn");
    // Opening again and choosing a page closes the drawer.
    await page.click("#menuBtn");
    await page.waitForSelector("#sidebar.open");
    await page.waitForTimeout(320);
    const navBox = await page.locator('.nav-item[data-page="users"]').boundingBox();
    assert.equal(navBox.height >= 44, true, "nav item touch target too small");
    await page.click('.nav-item[data-page="users"]');
    await page.waitForSelector("#page-users:not([hidden])");
    await page.waitForFunction(() => !document.getElementById("sidebar").classList.contains("open"));
    assert.equal(await page.getAttribute("#menuBtn", "aria-expanded"), "false");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("language switching: RTL Persian and LTR English", async () => {
    const { context, page, errors } = await newPage();
    // Note: no language init script here, so the stored preference is tested across reloads.
    await page.goto(base + "/");
    await page.waitForSelector("#serverCards .server-card");
    assert.equal(await page.getAttribute("html", "dir"), "rtl");
    assert.equal(await page.getAttribute("html", "lang"), "fa");
    // Switch to English with the topbar control.
    await page.click("#langBtn");
    await page.waitForFunction(() => document.documentElement.lang === "en");
    assert.equal(await page.getAttribute("html", "dir"), "ltr");
    assert.equal(await page.evaluate(() => document.title), "TERMINAL | Management Panel");
    await page.waitForTimeout(150);
    // No untranslated Persian UI text remains on the dashboard.
    const visible = await page.evaluate(() => document.body.innerText);
    const persian = visible.split("\n").filter((line) => PERSIAN_RE.test(line));
    assert.deepEqual(persian, [], "Untranslated Persian text in English mode:\n" + persian.join("\n"));
    // Navigation and forms are translated too.
    await page.click('.nav-item[data-page="settings"]');
    await page.waitForSelector("#page-settings:not([hidden])");
    await page.waitForSelector("#backupsList .backup-row");
    await page.waitForSelector("#settingsMeta dl.facts");
    assert.equal((await page.locator('#page-settings [data-theme-option="dark"]').innerText()).trim(), "Dark");
    const settingsPersian = (await page.evaluate(() => document.body.innerText)).split("\n").filter((line) => PERSIAN_RE.test(line));
    assert.deepEqual(settingsPersian, [], "Untranslated Persian text on settings:\n" + settingsPersian.join("\n"));
    // Logs page toolbar, pager and rows are translated too.
    await page.click('.nav-item[data-page="logs"]');
    await page.waitForSelector("#page-logs:not([hidden])");
    await page.waitForSelector("#auditBody tr");
    await page.waitForSelector("#auditPager:not([hidden])");
    const logsPersian = (await page.evaluate(() => document.body.innerText)).split("\n").filter((line) => PERSIAN_RE.test(line));
    assert.deepEqual(logsPersian, [], "Untranslated Persian text on logs:\n" + logsPersian.join("\n"));
    await page.click('.nav-item[data-page="settings"]');
    await page.waitForSelector("#page-settings:not([hidden])");
    // Persisted language survives reload; switch back to Persian.
    await page.reload();
    await page.waitForSelector("#page-settings:not([hidden])");
    assert.equal(await page.getAttribute("html", "dir"), "ltr");
    await page.click("#langBtn");
    await page.waitForFunction(() => document.documentElement.lang === "fa");
    assert.equal(await page.getAttribute("html", "dir"), "rtl");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("theme switching: dark, light, system and persistence", async () => {
    const { context, page, errors } = await newPage();
    // Note: no theme init script here, so the stored preference is tested across reloads.
    await page.goto(base + "/");
    await page.waitForSelector("#page-dashboard:not([hidden])");
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), true);
    await page.click("#themeBtn");
    assert.equal(await page.evaluate(() => localStorage.getItem("terminal.theme")), "light");
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), false);
    await page.click("#themeBtn");
    assert.equal(await page.evaluate(() => localStorage.getItem("terminal.theme")), "system");
    // Context defaults to light color scheme in Playwright.
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), false);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    await page.reload();
    await page.waitForSelector("#page-dashboard:not([hidden])");
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), true);
    // Settings theme controls reflect the stored preference.
    await page.click('.nav-item[data-page="settings"]');
    await page.waitForSelector("#page-settings:not([hidden])");
    assert.equal(await page.getAttribute('[data-theme-option="system"]', "aria-pressed"), "true");
    await page.click('[data-theme-option="light"]');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("dark")), false);
    assert.equal(await page.getAttribute('[data-theme-option="light"]', "aria-pressed"), "true");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("users: modal validation, create, QR modal, confirm dialog, search empty state", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/users");
    await page.waitForSelector("#usersList .user-card");
    const before = await page.locator("#usersList .user-card").count();

    await page.click("#addUserBtn");
    await page.waitForSelector("#userModal:not([hidden])");
    // Focus moves into the dialog.
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "userName");
    // Validation: empty name.
    await page.click("#userSubmit");
    await page.waitForSelector("#userMessage:not([hidden])");
    assert.match(await page.textContent("#userMessage"), /نام کاربر/);
    assert.equal(await page.getAttribute("#userName", "aria-invalid"), "true");
    // Escape closes and restores focus to the trigger.
    await page.keyboard.press("Escape");
    await page.waitForSelector("#userModal", { state: "hidden" });
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "addUserBtn");

    // Create a fictional user.
    await page.click("#addUserBtn");
    await page.fill("#userName", "qa_user");
    await page.fill("#userQuota", "5");
    await page.click("#userSubmit");
    await page.waitForSelector("#userModal", { state: "hidden" });
    await page.waitForFunction((n) => document.querySelectorAll("#usersList .user-card").length === n + 1, before);
    assert.match(await page.textContent("#usersList"), /qa_user/);
    await page.waitForSelector(".toast-success");

    // QR modal opens with an SVG and closes with Escape.
    const qaCard = page.locator("#usersList .user-card", { hasText: "qa_user" });
    await qaCard.locator("button", { hasText: "QR" }).click();
    await page.waitForSelector("#qrModal:not([hidden])");
    assert.equal(await page.locator("#qrBox svg").count(), 1);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#qrModal", { state: "hidden" });

    // Delete uses the in-app confirm dialog, not window.confirm.
    let nativeDialog = false;
    page.on("dialog", () => { nativeDialog = true; });
    await qaCard.locator("button", { hasText: "حذف" }).click();
    await page.waitForSelector("#confirmModal:not([hidden])");
    assert.match(await page.textContent("#confirmDesc"), /qa_user/);
    await page.click("#confirmCancel");
    await page.waitForSelector("#confirmModal", { state: "hidden" });
    assert.match(await page.textContent("#usersList"), /qa_user/);
    await qaCard.locator("button", { hasText: "حذف" }).click();
    await page.waitForSelector("#confirmModal:not([hidden])");
    await page.click("#confirmOk");
    await page.waitForFunction(() => !document.getElementById("usersList").textContent.includes("qa_user"));
    assert.equal(nativeDialog, false);

    // Search with no result shows the distinct empty state.
    await page.fill("#userSearch", "zzz-no-such-user");
    await page.waitForFunction(() => {
      const el = document.getElementById("usersEmpty");
      return el && !el.hidden && el.textContent.includes("کاربری پیدا نشد");
    });
    await page.fill("#userSearch", "");
    await page.waitForSelector("#usersList .user-card");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("server and inbound forms: required fields and edit mode", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/servers");
    await page.waitForSelector("#serversList .server-card");
    await page.click("#addServerBtn");
    await page.waitForSelector("#serverMessage:not([hidden])");
    assert.match(await page.textContent("#serverMessage"), /همه فیلدها/);
    assert.equal(await page.getAttribute("#serverName", "aria-invalid"), "true");

    await page.goto(base + "/#/inbounds");
    await page.waitForSelector("#inboundsList .inbound-card");
    // Only the real protocol (VLESS + REALITY) is shown; no fake protocol select.
    assert.equal(await page.locator("#inboundProtocol").count(), 0);
    assert.match(await page.textContent('#page-inbounds .form-card'), /VLESS \+ REALITY/);
    // Edit mode fills the form and offers cancel.
    const card = page.locator("#inboundsList .inbound-card", { hasText: "pro-de-1" });
    await card.locator("button", { hasText: "ویرایش" }).click();
    assert.equal(await page.inputValue("#inboundTag"), "pro-de-1");
    assert.equal(await page.locator("#inboundCancel").isVisible(), true);
    assert.match(await page.textContent("#inboundFormTitle"), /ویرایش اتصال/);
    await page.click("#inboundCancel");
    assert.equal(await page.locator("#inboundCancel").isHidden(), true);
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("error state with retry when the API fails", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/users");
    await page.waitForSelector("#usersList .user-card");
    await page.route("**/api/users*", (route) => route.abort());
    await page.reload();
    await page.waitForSelector("#usersState .state-error");
    assert.match(await page.textContent("#usersState"), /بارگذاری کاربران ممکن نشد/);
    // Retry after the API recovers.
    await page.unroute("**/api/users*");
    await page.click("#usersState button");
    await page.waitForSelector("#usersList .user-card");
    assert.equal(await page.locator("#usersState").isHidden(), true);
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("logs: pagination, category filter, empty filter state and reset", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/logs");
    await page.waitForSelector("#auditBody tr");
    await page.waitForSelector("#auditPager:not([hidden])");
    const firstPageInfo = await page.textContent("#auditPageInfo");
    assert.match(firstPageInfo, /صفحه 1 از /);
    assert.equal((await page.locator("#auditBody tr").count()) <= 25, true);
    assert.equal(await page.locator("#auditPrevBtn").isDisabled(), true);
    assert.equal(await page.locator("#auditNextBtn").isDisabled(), false);

    await page.click("#auditNextBtn");
    await page.waitForFunction(() => /صفحه 2 از /.test(document.getElementById("auditPageInfo").textContent));
    assert.equal(await page.locator("#auditPrevBtn").isDisabled(), false);
    await page.click("#auditPrevBtn");
    await page.waitForFunction(() => /صفحه 1 از /.test(document.getElementById("auditPageInfo").textContent));

    // Category filter with no matching rows shows the distinct empty state, not the general empty state.
    await page.selectOption("#auditCategory", "backup");
    await page.click("#auditApplyBtn");
    await page.waitForSelector("#auditState .empty-state");
    assert.match(await page.textContent("#auditState"), /رویدادی با این فیلترها پیدا نشد/);
    assert.equal(await page.locator("#auditPager").isHidden(), true);

    // Clearing filters restores the table and pager.
    await page.click("#auditClearBtn");
    await page.waitForSelector("#auditBody tr");
    await page.waitForSelector("#auditPager:not([hidden])");
    assert.match(await page.textContent("#auditPageInfo"), /صفحه 1 از /);

    // Date filter for a future day returns no events.
    await page.fill("#auditFrom", "2099-01-01");
    await page.click("#auditApplyBtn");
    await page.waitForSelector("#auditState .empty-state");
    await page.click("#auditClearBtn");
    await page.waitForSelector("#auditBody tr");
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("backup management: list, validate, create with confirmation; About shows real details", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/settings");
    await page.waitForSelector("#page-settings:not([hidden])");
    await page.waitForSelector("#backupsList .backup-row");
    const rowsBefore = await page.locator("#backupsList .backup-row").count();
    assert.equal(rowsBefore >= 1, true);

    // Validate the first backup: real integrity result shown on the row.
    const firstRow = page.locator("#backupsList .backup-row").first();
    const fileName = await firstRow.locator(".backup-row-file").innerText();
    assert.match(fileName, /^terminal-backup-[0-9A-Za-z-]+\.db$/);
    await firstRow.locator("button").click();
    await page.waitForFunction((name) => {
      const el = document.querySelector(`[data-backup-status="${name}"]`);
      return el && el.textContent.trim() === "سالم";
    }, fileName);

    // Create a new backup after the in-app confirmation.
    await page.click("#createBackupBtn");
    await page.waitForSelector("#confirmModal:not([hidden])");
    await page.click("#confirmOk");
    await page.waitForFunction((n) => document.querySelectorAll("#backupsList .backup-row").length === n + 1, rowsBefore);
    const newestFile = await page.locator("#backupsList .backup-row .backup-row-file").first().innerText();
    assert.match(newestFile, /^terminal-backup-[0-9A-Za-z-]+\.db$/);
    assert.notEqual(newestFile, fileName);
    await page.waitForSelector(".toast-success");

    // About card: real app name, version and device time zone (not hard-coded values).
    await page.waitForSelector("#settingsMeta dl.facts");
    const about = await page.textContent("#settingsMeta");
    assert.match(about, /TERMINAL Panel/);
    assert.match(about, /v0\.1\.0/);
    const expectedTz = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "");
    if (expectedTz) assert.match(about, new RegExp(expectedTz.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(about, /نام برنامه/);
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("local server form hides SSH fields, shows local badge and About status", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/servers");
    await page.waitForSelector("#serversList .server-card");
    assert.equal(await page.locator("#sshFields").isVisible(), true);
    assert.equal(await page.locator("#localFields").isHidden(), true);
    await page.selectOption("#serverTransport", "local");
    assert.equal(await page.locator("#sshFields").isHidden(), true);
    assert.equal(await page.locator("#localFields").isVisible(), true);
    await page.fill("#serverName", "Local Railway");
    await page.click("#addServerBtn");
    await page.waitForFunction(() => {
      const list = document.getElementById("serversList");
      return list && list.textContent.includes("Local Railway");
    });
    const card = page.locator("#serversList .server-card", { hasText: "Local Railway" });
    assert.match(await card.innerText(), /محلی/);
    assert.match(await card.innerText(), /میزبان محلی بدون SSH/);
    // The form resets back to the default SSH transport.
    assert.equal(await page.inputValue("#serverTransport"), "ssh");
    assert.equal(await page.locator("#sshFields").isVisible(), true);
    // About card shows local Xray status and the registered local process.
    await page.goto(base + "/#/settings");
    await page.waitForSelector("#settingsMeta dl.facts");
    const about = await page.textContent("#settingsMeta");
    assert.match(about, /وضعیت Xray محلی/);
    assert.match(about, /پروسه Xray/);
    assert.match(about, /Local Railway/);
    assert.deepEqual(errors, []);
    await context.close();
  });

  await t.test("accessibility basics: labels, live regions, account menu, sidebar collapse", async () => {
    const { context, page, errors } = await newPage();
    await page.goto(base + "/#/settings");
    await page.waitForSelector("#page-settings:not([hidden])");
    for (const id of ["usernameCurrentPass", "newUsername", "passwordCurrentPass", "newPassword", "confirmPassword"]) {
      assert.equal(await page.locator(`label[for="${id}"]`).count(), 1, "missing label for " + id);
    }
    assert.equal(await page.locator("#toastRegion[aria-live]").count(), 1);
    // Account menu opens, focuses the first item and closes with Escape.
    await page.click("#accountBtn");
    await page.waitForSelector("#accountMenu:not([hidden])");
    assert.equal(await page.getAttribute("#accountBtn", "aria-expanded"), "true");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#accountMenu", { state: "hidden" });
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "accountBtn");
    // Desktop sidebar collapses and stays collapsed after reload.
    await page.click("#sidebarToggle");
    assert.equal(await page.evaluate(() => document.body.classList.contains("sidebar-collapsed")), true);
    await page.reload();
    await page.waitForSelector("#page-settings:not([hidden])");
    assert.equal(await page.evaluate(() => document.body.classList.contains("sidebar-collapsed")), true);
    assert.equal(await page.getAttribute("#sidebarToggle", "aria-expanded"), "false");
    await page.click("#sidebarToggle");
    // Logout via account menu returns to login.
    await page.click("#accountBtn");
    await page.click("#accountLogout");
    await page.waitForURL(base + "/login.html");
    assert.deepEqual(errors, []);
    await context.close();
  });
});
