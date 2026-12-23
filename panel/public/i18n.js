(function () {
  "use strict";

  const STORAGE_KEY = "terminal.lang";
  const THEME_KEY = "terminal.theme";
  const CODE_CHARS = "01ABCDEFabcdef{}[]<>/\\|=+-*#$%&@";

  const BASE_TEXT = new WeakMap();
  const BASE_ATTRS = new WeakMap();

  function currentLang() {
    return localStorage.getItem(STORAGE_KEY) || "fa";
  }

  function currentTheme() {
    try { return localStorage.getItem(THEME_KEY) || "dark"; } catch (e) { return "dark"; }
  }

  function updateThemeControls() {
    const dark = document.documentElement.classList.contains("dark");
    const lang = currentLang();
    document.querySelectorAll("[data-theme-label]").forEach(function (el) {
      el.textContent = lang === "en"
        ? (dark ? "Green & Black" : "Green & White")
        : (dark ? "سبز و مشکی" : "سبز و سفید");
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0E1511" : "#F4FBF4");
  }

  function updateLangControls() {
    const lang = currentLang();
    document.querySelectorAll("[data-lang-code]").forEach(function (el) {
      el.textContent = lang === "en" ? "EN" : "FA";
    });
  }

  function applyTheme(theme, persist) {
    const dark = theme !== "light";
    if (persist) { try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch (e) { /* ignore */ } }
    document.documentElement.classList.toggle("dark", dark);
    updateThemeControls();
    try { window.dispatchEvent(new CustomEvent("terminal:theme", { detail: { theme: dark ? "dark" : "light" } })); } catch (e) { /* ignore */ }
  }

  const EN = {
    "۰": "0",
    "۱": "1",
    "۲": "2",
    "۳": "3",
    "۴": "4",
    "۵": "5",
    "۶": "6",
    "۷": "7",
    "۸": "8",
    "۹": "9",
    "TERMINAL": "TERMINAL",
    "پنل مدیریت سرور و اتصال‌ها": "Server & Connection Management Panel",
    "پنل مدیریت": "Management Panel",
    "ورود به پنل": "Panel Login",
    "ورود مدیر": "Admin Login",
    "راه‌اندازی اولیه": "Initial Setup",
    "برای ورود، نام کاربری و رمز عبور خود را وارد کن.": "Enter your username and password to sign in.",
    "هنوز حسابی وجود ندارد. با کد راه‌اندازی، حساب مدیر اصلی را بساز.": "No account yet. Create the main admin account with the setup code.",
    "نام کاربری": "Username",
    "رمز عبور": "Password",
    "رمز عبور (حداقل ۱۰ نویسه)": "Password (min 10 chars)",
    "کد راه‌اندازی": "Setup code",
    "نام کاربری مدیر": "Admin username",
    "ورود": "Sign in",
    "ورود موفق": "Successful sign-in",
    "ساخت حساب مدیر": "Create admin account",
    "خروج": "Sign out",
    "مدیر": "Admin",

    "COMMAND CENTER": "COMMAND CENTER",
    "نمای کلی": "Overview",
    "مدیریت یکپارچه سرورها، اتصال‌ها و فعالیت‌ها. داده‌های AUTO و PRO مشترک است.": "Unified management of servers, connections and activity. AUTO and PRO share data.",
    "حالت کاری": "Work mode",
    "AUTO": "AUTO",
    "PRO": "PRO",
    "تغییر حالت داده‌ها را پاک نمی‌کند": "Changing mode does not delete data",

    "سرورها": "Servers",
    "اتصال SSH فعال است؛ هر سرور را می‌توانی تست کنی": "SSH connection is active; you can test each server",
    "اتصال‌ها": "Connections",
    "هسته مشترک برای AUTO و PRO": "Shared core for AUTO and PRO",
    "حالت فعلی": "Current mode",
    "رویدادهای ثبت‌شده": "Recorded events",
    "همه عملیات مهم در لاگ ثبت می‌شود": "All important operations are logged",

    "«تست اتصال» ارتباط SSH را بررسی می‌کند. «راه‌اندازی AUTO» نسخه رسمی Xray را نصب و یک اتصال VLESS REALITY می‌سازد.": "\"Test connection\" checks the SSH link. \"AUTO setup\" installs official Xray and creates one VLESS REALITY connection.",
    "تست اتصال": "Test connection",
    "تست اتصال موفق": "Connection test passed",
    "تست اتصال ناموفق": "Connection test failed",
    "اتصال مسدود شد": "Connection blocked",
    "در حال تست…": "Testing…",
    "اتصال برقرار شد (": "Connection established (",
    " میلی‌ثانیه).": " ms).",
    "تست اتصال انجام نشد.": "Connection test did not run.",

    "نام": "Name",
    "آدرس": "Address",
    "کاربر SSH": "SSH user",
    "روش ورود": "Login method",
    "وضعیت": "Status",
    "عملیات": "Actions",
    "پورت SSH": "SSH port",
    "رمز SSH": "SSH password",
    "کلید خصوصی": "Private key",
    "کلید خصوصی SSH": "SSH private key",
    "هنوز سروری ثبت نشده است.": "No server registered yet.",

    "افزودن سرور": "Add server",
    "فقط سرورهایی را ثبت کن که مالک آن هستی یا اجازه مدیریت آن را داری.": "Only register servers you own or are allowed to manage.",
    "نام سرور": "Server name",
    "آدرس سرور یا IP": "Server address or IP",
    "مثلاً سرور فرانکفورت": "e.g. Frankfurt server",
    "ثبت سرور": "Register server",
    "رمز یا کلید فقط رمزنگاری‌شده در پایگاه داده ذخیره می‌شود و دیگر نمایش داده نمی‌شود.": "The secret is stored encrypted and never shown again.",

    "مدیریت اتصال‌ها": "Connection management",
    "در حالت PRO اتصال VLESS REALITY دستی بساز، ویرایش کن یا فعال و غیرفعال کن. سپس با «اعمال روی سرور» همه اتصال‌های فعال (AUTO و PRO) روی Xray اعمال می‌شود.": "In PRO mode, manually create, edit, enable or disable VLESS REALITY connections. Then apply all active connections (AUTO and PRO) to Xray with \"Apply to server\".",
    "اعمال روی سرور": "Apply to server",
    "برای مدیریت دستی اتصال‌ها حالت کاری را روی PRO بگذار.": "Set work mode to PRO to manage connections manually.",
    "سرور": "Server",
    "برچسب اتصال": "Connection tag",
    "پورت": "Port",
    "SNI (دامنه REALITY)": "SNI (REALITY domain)",
    "افزودن اتصال": "Add connection",
    "ذخیره تغییرات": "Save changes",
    "انصراف از ویرایش": "Cancel edit",
    "فعال": "Active",
    "غیرفعال": "Inactive",
    "غیرفعال کن": "Disable",
    "فعال کن": "Enable",
    "ویرایش": "Edit",
    "حذف": "Delete",
    "قفل AUTO": "AUTO locked",
    "فقط در PRO": "PRO only",

    "اتصال‌های ساخته‌شده": "Created connections",
    "خروجی حالت AUTO و PRO در همین جدول مشترک است. لینک اتصال را محرمانه نگه دار.": "AUTO and PRO output is in this shared table. Keep connection links secret.",
    "برچسب": "Tag",
    "پروتکل": "Protocol",
    "حالت": "Mode",
    "لینک اتصال": "Connection link",
    "کپی لینک": "Copy link",
    "هنوز اتصالی ساخته نشده است.": "No connection created yet.",
    "لینک اتصال کپی شد. آن را محرمانه نگه دار.": "Connection link copied. Keep it secret.",
    "کپی لینک ممکن نشد. لینک را دستی انتخاب و کپی کن.": "Could not copy link. Select and copy it manually.",

    "فعالیت‌های اخیر": "Recent activity",
    "هر ورود، تغییر حالت و ثبت سرور با زمان و کاربر ثبت می‌شود.": "Every sign-in, mode change and server registration is logged with time and user.",
    "زمان": "Time",
    "کاربر": "User",
    "هدف": "Target",
    "IP": "IP",
    "به‌روزرسانی": "Refresh",
    "به‌روزرسانی شد.": "Refreshed.",

    "در حال راه‌اندازی…": "Setting up…",
    "Xray نصب شد و اتصال AUTO ساخته شد.": "Xray installed and AUTO connection created.",
    "راه‌اندازی AUTO انجام نشد.": "AUTO setup did not run.",
    "در حال اعمال…": "Applying…",
    "کانفیگ روی سرور اعمال شد (": "Config applied to server (",
    " اتصال).": " connections).",
    "اعمال کانفیگ انجام نشد.": "Config apply did not run.",
    "اتصال فعال شد.": "Connection enabled.",
    "اتصال غیرفعال شد.": "Connection disabled.",
    "اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.": "Connection deleted. Apply config to remove it from server.",
    "اتصال ساخته شد. حالا کانفیگ را روی سرور اعمال کن.": "Connection created. Now apply config to server.",
    "اتصال ویرایش شد. برای اعمال، کانفیگ را روی سرور اعمال کن.": "Connection edited. Apply config to server.",
    "حالت کاری به ": "Work mode changed to ",
    " تغییر کرد.": ".",
    "سرور ثبت شد و اطلاعات محرمانه رمزنگاری شد.": "Server registered and secrets encrypted.",
    "همه فیلدها را پر کن.": "Fill in all fields.",
    "برچسب و پورت را پر کن.": "Fill in tag and port.",
    "اول یک سرور ثبت و انتخاب کن.": "Register and select a server first.",
    "اول یک سرور انتخاب کن.": "Select a server first.",
    "اتصال «": "Connection \"",
    "» از پنل حذف شود؟": "\" delete from panel?",

    "TERMINAL — مرحله ۴: مدیریت اتصال‌ها در حالت PRO": "TERMINAL — Stage 4: Connection management in PRO mode",
    "هسته و پایگاه داده مشترک برای AUTO و PRO؛ تغییر حالت داده‌ها را پاک نمی‌کند.": "Shared core and database for AUTO and PRO; changing mode does not delete data.",

    "در حال باز کردن پنل...": "Opening panel...",
    "ورود موفق بود. در حال باز کردن پنل...": "Sign-in successful. Opening panel...",
    "حساب مدیر ساخته شد. حالا وارد شو.": "Admin account created. Sign in now.",
    "ارتباط با سرور برقرار نشد.": "Could not reach server.",
    "درخواست انجام نشد.": "Request failed.",
    "ابتدا وارد شو.": "Sign in first.",
    "نام کاربری و رمز عبور را وارد کن.": "Enter username and password.",
    "رمز عبور باید حداقل ۱۰ نویسه باشد.": "Password must be at least 10 characters.",

    "در انتظار اتصال": "Pending connection",
    "متصل": "Connected",
    "خطا در اتصال": "Connection error",
    "احراز هویت رد شد": "Authentication rejected",
    "ثبت کلید میزبان": "Host key trusted",
    "راه‌اندازی AUTO": "AUTO setup",
    "خطا در راه‌اندازی AUTO": "AUTO setup failed",
    "اعمال کانفیگ Xray": "Apply Xray config",
    "خطا در اعمال کانفیگ": "Config apply failed",
    "ساخت اتصال": "Create connection",
    "ویرایش اتصال": "Edit connection",
    "حذف اتصال": "Delete connection",
    "تغییر حالت کاری": "Change work mode",
    "ثبت سرور": "Register server",

    "AUTO فعال": "AUTO active",
    "راه‌اندازی AUTO": "AUTO setup",

    "داشبورد": "Dashboard",
    "اینباندها": "Inbounds",
    "مدیریت سرورها": "Manage servers",
    "برای مدیریت سرورها به صفحهٔ سرورها بروید.": "Go to the Servers page to manage servers.",
    "پیشرفته": "Advanced",
    "تغییر نام کاربری": "Change username",
    "تغییر رمز عبور": "Change password",
    "رمز عبور فعلی": "Current password",
    "نام کاربری جدید": "New username",
    "رمز عبور جدید": "New password",
    "تکرار رمز عبور جدید": "Repeat new password",
    "نام کاربری تغییر کرد.": "Username changed.",
    "رمز عبور تغییر کرد.": "Password changed.",
    "رمز عبور جدید و تکرار آن یکسان نیست.": "New password and repeat do not match.",
    "افزودن اینباند": "Add inbound",
    "لیست اینباندها": "Inbound list",
    "هنوز اینباندی ساخته نشده است.": "No inbound created yet.",
    "تنظیمات": "Settings",
    "لاگ‌ها": "Logs",
    "میزبان پنل": "Panel host",
    "داده واقعی از سروری که پنل روی آن اجرا می‌شود.": "Real data from the server running the panel.",
    "ترافیک شبکه": "Network traffic",
    "نرخ واقعی ارسال/دریافت روی میزبان پنل.": "Real send/receive rate on the panel host.",
    "وضعیت سرورها": "Server status",
    "افزودن سرور": "Add server",
    "افزودن اینباند": "Add inbound",
    "تست همه": "Test all",
    "هنوز سروری ثبت نشده است. با «افزودن سرور» شروع کن.": "No server registered yet. Start with \"Add server\".",
    "هنوز سروری ثبت نشده است.": "No server registered yet.",
    "Uptime": "Uptime",
    "Load avg": "Load avg",
    "رویدادها": "Events",
    "TERMINAL | پنل مدیریت": "TERMINAL | Management Panel",
    "پنل مدیریت": "Management Panel",
    "آدرس یا IP": "Address or IP",
    "افزودن": "Add",
    "انصراف": "Cancel",
    "ثبت و تست اتصال SSH به سرورها.": "Register and test SSH connections to servers.",
    "زبان": "Language",
    "ساخت، ویرایش، حذف و روشن/خاموش کردن اتصال‌ها.": "Create, edit, delete and toggle connections.",
    "فعالیت‌های اخیر سیستم.": "Recent system activity.",
    "لیست سرورها": "Server list",
    "لینک": "Link",
    "نمای کلی سرورها، اتصال‌ها و فعالیت‌ها.": "Overview of servers, connections and activity.",
    "تست": "Test",
    "تست همه انجام شد.": "Test all done.",
    "سروری برای تست نیست.": "No server to test.",
    "هنوز سروری ثبت نشده است": "No server registered yet.",
    "رد کردن": "Skip",
    "تلاش ناموفق ورود": "Failed sign-in attempt",
    "در حال تست ": "Testing ",
    " سرور…": " servers…",
    "آخرین تست": "Last test",
    "تست نشده": "Not tested",
    "کاربر": "User",

    "منو": "Menu",
    "باز کردن منو": "Open menu",
    "بستن منو": "Close menu",
    "بستن": "Close",
    "تغییر زبان": "Change language",
    "تغییر تم": "Toggle theme",
    "سبز و مشکی": "Green & Black",
    "سبز و سفید": "Green & White",
    "خروج از حساب": "Sign out",
    "حالت فعلی را انتخاب کن. تغییر حالت داده‌ای را پاک نمی‌کند.": "Choose the current mode. Changing mode does not delete data.",
    "زبان پنل را انتخاب کن.": "Choose the panel language.",
    "نام کاربری حساب مدیر.": "Admin account username.",
    "رمز عبور حساب مدیر.": "Admin account password.",

    "کاربران": "Users",
    "ساخت و مدیریت کاربران، حجم، انقضا و لینک‌ها.": "Create and manage users, volume, expiry and links.",
    "کاربر جدید": "New user",
    "جستجوی نام، اینباند یا سرور…": "Search name, inbound or server…",
    "جستجوی کاربر": "Search users",
    "هنوز کاربری ساخته نشده است.": "No user created yet.",
    "کاربری پیدا نشد.": "No user found.",
    "تاریخ انقضا درست نیست.": "Expiry date is not valid.",
    "برای اعمال حجم و انقضا روی هسته، کانفیگ را در صفحه اینباندها روی سرور اعمال کن.": "To apply volume and expiry on the core, apply the config on the server in the Inbounds page.",
    "ساخت کاربر جدید": "Create new user",
    "ویرایش کاربر": "Edit user",
    "اینباند": "Inbound",
    "نام کاربر": "User name",
    "حجم (GB)": "Volume (GB)",
    "خالی = نامحدود": "Empty = unlimited",
    "تاریخ انقضا": "Expiry date",
    "خالی گذاشتن حجم یعنی نامحدود. خالی گذاشتن تاریخ یعنی بدون انقضا.": "Empty volume means unlimited. Empty date means no expiry.",
    "ایجاد کاربر": "Create user",
    "حجم مصرفی": "Used volume",
    "نامحدود": "Unlimited",
    "بدون انقضا": "No expiry",
    "منقضی شده": "Expired",
    "اتمام حجم": "Quota used",
    "کمتر از ۱ روز مانده": "Less than 1 day left",
    "لینک اشتراک": "Subscription link",
    "کپی لینک اشتراک": "Copy subscription link",
    "کپی لینک اتصال": "Copy connection link",
    "کپی شد.": "Copied.",
    "ریست ترافیک": "Reset traffic",
    "ترافیک ریست شد.": "Traffic reset.",
    "کاربر ساخته شد.": "User created.",
    "کاربر ویرایش شد.": "User updated.",
    "کاربر حذف شد.": "User deleted.",
    "کاربر فعال شد.": "User enabled.",
    "کاربر غیرفعال شد.": "User disabled.",
    "نام کاربر را وارد کن.": "Enter a user name.",
    "حجم باید عدد مثبت باشد.": "Volume must be a positive number.",
    "اول یک اینباند انتخاب کن.": "Select an inbound first.",
    "هنوز اینباندی ساخته نشده است. اول از صفحه اینباندها یکی بساز.": "No inbound yet. Create one in the Inbounds page first.",
    "QR لینک اشتراک": "Subscription link QR",
    "این QR را کاربر با برنامه خود اسکن کند.": "The user scans this QR with their app.",
    "لینک اشتراک کپی شد. آن را محرمانه نگه دار.": "Subscription link copied. Keep it secret.",
    "لینک اتصال کپی شد. آن را محرمانه نگه دار.": "Connection link copied. Keep it secret.",
    "کپی ممکن نشد.": "Copy failed.",
    "ساخت کاربر": "Create user",
    "ویرایش کاربر": "Edit user",
    "حذف کاربر": "Delete user",
    "ریست ترافیک": "Reset traffic",
    "غیرفعال‌سازی خودکار کاربر": "Auto disable user",
    "کاربر «": "User \"",
    "» حذف شود؟": "\" delete?",
    "ریست ترافیک «": "Reset traffic for \"",
    "» انجام شود؟": "\"?",
    "شمارنده هسته در اولین اتصال صفر می‌شود.": "The core counter resets on the next sync.",
    "کاربر غیرفعال است.": "User is disabled.",
    "این کاربر منقضی شده است.": "This user is expired.",
    "حجم این کاربر تمام شده است.": "This user quota is used up.",
    "کاربر فعال است.": "User is active.",
    "بدون محدودیت": "No limit",
  };

  const REVERSE = {};
  Object.keys(EN).forEach(function (k) {
    const v = EN[k];
    if (REVERSE[v] === undefined) REVERSE[v] = k;
  });

  const ATTRS = ["title", "placeholder", "aria-label", "data-label"];

  function captureBase(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      if (!BASE_TEXT.has(root)) BASE_TEXT.set(root, root.nodeValue);
      return;
    }
    if (root.nodeType !== 1) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (!BASE_TEXT.has(node)) BASE_TEXT.set(node, node.nodeValue);
    }
    // attributes
    const els = root.querySelectorAll ? root.querySelectorAll("*") : [];
    Array.prototype.forEach.call(els, function (el) {
      if (!BASE_ATTRS.has(el)) BASE_ATTRS.set(el, {});
      const stored = BASE_ATTRS.get(el);
      ATTRS.forEach(function (attr) {
        const v = el.getAttribute(attr);
        if (v !== null && stored[attr] === undefined) stored[attr] = v;
      });
    });
    if (!BASE_ATTRS.has(root)) BASE_ATTRS.set(root, {});
    const rootStored = BASE_ATTRS.get(root);
    ATTRS.forEach(function (attr) {
      const v = root.getAttribute && root.getAttribute(attr);
      if (v !== null && rootStored[attr] === undefined) rootStored[attr] = v;
    });
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    if (!BASE_TEXT.has(node)) BASE_TEXT.set(node, node.nodeValue);
    const base = BASE_TEXT.get(node);
    if (!base) return;
    const trimmed = base.trim();
    if (!trimmed) return;
    const lang = currentLang();
    const replacement = lang === "en" ? (EN[trimmed] !== undefined ? EN[trimmed] : trimmed) : (REVERSE[trimmed] !== undefined ? REVERSE[trimmed] : trimmed);
    node.nodeValue = base.split(trimmed).join(replacement);
  }

  function translateElementAttrs(el) {
    if (!el || el.nodeType !== 1) return;
    if (!BASE_ATTRS.has(el)) BASE_ATTRS.set(el, {});
    const stored = BASE_ATTRS.get(el);
    ATTRS.forEach(function (attr) {
      const current = el.getAttribute(attr);
      if (current === null) return;
      if (stored[attr] === undefined) stored[attr] = current;
      const base = stored[attr];
      if (!base) return;
      const lang = currentLang();
      const replacement = lang === "en" ? (EN[base] !== undefined ? EN[base] : base) : (REVERSE[base] !== undefined ? REVERSE[base] : base);
      el.setAttribute(attr, replacement);
    });
  }

  function translateTree(root) {
    if (!root) return;
    captureBase(root);
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) translateTextNode(node);
    const els = root.querySelectorAll ? root.querySelectorAll("*") : [];
    Array.prototype.forEach.call(els, translateElementAttrs);
    translateElementAttrs(root);
  }

  function setLang(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang === "en" ? "en" : "fa";
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.lang === lang);
    });
    translateTree(document.documentElement);
    updateLangControls();
    updateThemeControls();
    try { window.dispatchEvent(new CustomEvent("terminal:lang", { detail: { lang: lang } })); } catch (e) { /* ignore */ }
  }

  function initHackerCode() {
    const el = document.getElementById("hackCode");
    if (!el) return;
    let out = "";
    const cols = 120;
    const rows = 60;
    for (let r = 0; r < rows; r++) {
      let line = "";
      for (let c = 0; c < cols; c++) {
        line += Math.random() < 0.12 ? CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)] : " ";
      }
      out += line + "\n";
    }
    el.textContent = out;
  }

  function initToggles() {
    document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLang(btn.dataset.lang);
      });
    });
    document.querySelectorAll("[data-lang-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setLang(currentLang() === "fa" ? "en" : "fa");
      });
    });
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark", true);
      });
    });
  }

  window.t = function (s) {
    if (currentLang() === "en" && EN[s] !== undefined) return EN[s];
    if (currentLang() === "fa") {
      // if someone passes English, try reverse
      if (REVERSE[s] !== undefined) return REVERSE[s];
    }
    return s;
  };
  window.currentLang = currentLang;
  window.setLang = setLang;

  applyTheme(currentTheme(), false);

  document.addEventListener("DOMContentLoaded", function () {
    initHackerCode();
    initToggles();
    applyTheme(currentTheme(), false);
    setLang(currentLang());
    const obs = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 || n.nodeType === 3) translateTree(n);
        });
      });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
})();