(function () {
  "use strict";

  const STORAGE_KEY = "terminal.lang";
  const THEME_KEY = "terminal.theme";
  const THEME_PREFS = ["dark", "light", "system"];

  const BASE_TEXT = new WeakMap();
  const BASE_ATTRS = new WeakMap();
  const BASE_TITLE = document.title;

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function currentLang() {
    return safeGet(STORAGE_KEY) === "en" ? "en" : "fa";
  }

  function themePref() {
    const stored = safeGet(THEME_KEY);
    return THEME_PREFS.indexOf(stored) >= 0 ? stored : "dark";
  }

  const lightQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
  function resolveTheme(pref) {
    if (pref === "system") return lightQuery && lightQuery.matches ? "light" : "dark";
    return pref === "light" ? "light" : "dark";
  }

  const THEME_LABELS = {
    dark: { fa: "تیره", en: "Dark" },
    light: { fa: "روشن", en: "Light" },
    system: { fa: "پیش‌فرض سیستم", en: "System default" },
  };

  function updateThemeControls() {
    const pref = themePref();
    const resolved = resolveTheme(pref);
    const lang = currentLang();
    document.querySelectorAll("[data-theme-label]").forEach(function (el) {
      el.textContent = THEME_LABELS[pref][lang];
    });
    document.querySelectorAll("[data-theme-option]").forEach(function (btn) {
      const active = btn.dataset.themeOption === pref;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("active", active);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#F4F7F5" : "#090E0C");
    const themeBtn = document.querySelector("[data-theme-toggle]");
    if (themeBtn) themeBtn.setAttribute("aria-label", lang === "en" ? "Toggle theme: " + THEME_LABELS[pref].en : "تغییر تم: " + THEME_LABELS[pref].fa);
  }

  function updateLangControls() {
    const lang = currentLang();
    document.querySelectorAll("[data-lang-code]").forEach(function (el) {
      el.textContent = lang === "en" ? "EN" : "FA";
    });
    document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const langBtn = document.querySelector("[data-lang-toggle]");
    if (langBtn) langBtn.setAttribute("aria-label", lang === "en" ? "Change language" : "تغییر زبان");
  }

  function applyTheme(pref, persist) {
    const normalized = THEME_PREFS.indexOf(pref) >= 0 ? pref : "dark";
    if (persist) safeSet(THEME_KEY, normalized);
    const resolved = resolveTheme(normalized);
    document.documentElement.classList.toggle("dark", resolved !== "light");
    document.documentElement.dataset.themePref = normalized;
    document.documentElement.dataset.theme = resolved;
    updateThemeControls();
    try { window.dispatchEvent(new CustomEvent("terminal:theme", { detail: { theme: resolved, pref: normalized } })); } catch (e) { /* ignore */ }
  }

  function cycleTheme() {
    const current = themePref();
    const next = THEME_PREFS[(THEME_PREFS.indexOf(current) + 1) % THEME_PREFS.length];
    applyTheme(next, true);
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

    /* General */
    "پنل مدیریت سرور و اتصال‌ها": "Server & Connection Management Panel",
    "پنل مدیریت": "Management Panel",
    "ورود به پنل": "Panel Login",
    "TERMINAL | پنل مدیریت": "TERMINAL | Management Panel",
    "TERMINAL | ورود به پنل": "TERMINAL | Panel Login",
    "مدیر": "Admin",
    "حساب مدیر": "Admin account",
    "مدیریت": "Management",
    "تأیید": "Confirm",
    "انصراف": "Cancel",
    "بستن": "Close",
    "بستن اعلان": "Dismiss notification",
    "اعلان‌ها": "Notifications",
    "تلاش دوباره": "Retry",
    "به‌روزرسانی": "Refresh",
    "به‌روزرسانی شد.": "Refreshed.",
    "در حال پردازش…": "Processing…",
    "در حال ذخیره…": "Saving…",
    "در حال ثبت…": "Registering…",
    "در حال حذف…": "Deleting…",
    "درخواست انجام نشد.": "Request failed.",
    "خطای شبکه. اتصال را بررسی کن.": "Network error. Check your connection.",
    "زمان درخواست تمام شد.": "Request timed out.",
    "خطای سرور. کمی بعد دوباره امتحان کن.": "Server error. Try again shortly.",
    "نشست منقضی شده است. دوباره وارد شو.": "Session expired. Sign in again.",
    "دسترسی مجاز نیست.": "Permission denied.",
    "درخواست رد شد.": "Request rejected.",
    "تلاش‌های زیاد. کمی بعد دوباره امتحان کن.": "Too many attempts. Try again shortly.",
    "حجم درخواست زیاد است.": "Request is too large.",

    /* Navigation and layout */
    "پرش به محتوای اصلی": "Skip to main content",
    "منو": "Menu",
    "باز کردن منو": "Open menu",
    "بستن منو": "Close menu",
    "جمع کردن نوار کناری": "Collapse sidebar",
    "باز کردن نوار کناری": "Expand sidebar",
    "منوی حساب کاربری": "Account menu",
    "تغییر زبان": "Change language",
    "تغییر تم": "Toggle theme",
    "مسیر صفحه": "Breadcrumb",
    "خروج از حساب": "Sign out",
    "خروج": "Sign out",
    "داشبورد": "Dashboard",
    "اینباندها": "Inbounds",
    "کاربران": "Users",
    "سرورها": "Servers",
    "تنظیمات": "Settings",
    "لاگ‌ها": "Logs",

    /* Theme and language */
    "تیره": "Dark",
    "روشن": "Light",
    "پیش‌فرض سیستم": "System default",
    "زبان": "Language",
    "زبان پنل را انتخاب کن.": "Choose the panel language.",
    "تم": "Theme",
    "ظاهر پنل را انتخاب کن.": "Choose the panel appearance.",

    /* Login and setup */
    "ورود مدیر": "Admin Login",
    "برای ورود، نام کاربری و رمز عبور خود را وارد کن.": "Enter your username and password to sign in.",
    "راه‌اندازی اولیه": "Initial Setup",
    "هنوز حسابی وجود ندارد. حساب مدیر اصلی را بساز.": "No account yet. Create the main admin account.",
    "کد راه‌اندازی هنگام شروع پنل در لاگ‌های سرور چاپ می‌شود. اگر متغیر TERMINAL_SETUP_TOKEN تنظیم شده باشد، همان مقدار است.": "The setup code is printed in the server logs when the panel starts. If TERMINAL_SETUP_TOKEN is set, that value is used.",
    "این نصب آماده یک‌کلیک است. همین حالا نام کاربری و رمز عبور مدیر را انتخاب کن و حساب را بساز.": "This one-click deployment is ready. Choose the admin username and password now and create the account.",
    "نام کاربری": "Username",
    "رمز عبور": "Password",
    "رمز عبور (حداقل ۱۰ نویسه)": "Password (min 10 chars)",
    "کد راه‌اندازی": "Setup code",
    "نام کاربری مدیر": "Admin username",
    "۳ تا ۳۲ نویسه: حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط.": "3 to 32 characters: English letters, digits, dot, hyphen or underscore.",
    "رمز عبور باید حداقل ۱۰ نویسه باشد.": "Password must be at least 10 characters.",
    "نمایش رمز عبور": "Show password",
    "پنهان کردن رمز عبور": "Hide password",
    "در حال بررسی وضعیت…": "Checking status…",
    "در حال ورود…": "Signing in…",
    "در حال ساخت حساب…": "Creating account…",
    "ورود": "Sign in",
    "ورود موفق": "Successful sign-in",
    "ساخت حساب مدیر": "Create admin account",
    "نام کاربری و رمز عبور را وارد کن.": "Enter username and password.",
    "همه فیلدها را پر کن.": "Fill in all fields.",
    "ورود موفق بود. در حال باز کردن پنل...": "Sign-in successful. Opening panel...",
    "حساب مدیر ساخته شد. حالا وارد شو.": "Admin account created. Sign in now.",
    "ارتباط با سرور برقرار نشد.": "Could not reach server.",
    "ابتدا وارد شو.": "Sign in first.",
    "نام کاربری باید ۳ تا ۳۲ نویسه باشد: حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط.": "Username must be 3 to 32 characters: English letters, digits, dot, hyphen or underscore.",
    "رمز عبور باید حداقل ۱۰ و حداکثر ۲۰۰ نویسه باشد.": "Password must be 10 to 200 characters.",
    "حساب مدیر قبلاً ساخته شده است.": "Admin account is already created.",
    "کد راه‌اندازی درست نیست.": "Setup code is not valid.",
    "نام کاربری یا رمز عبور درست نیست.": "Username or password is incorrect.",
    "رمز عبور فعلی درست نیست.": "Current password is incorrect.",
    "این نام کاربری قبلاً استفاده شده است.": "This username is already in use.",

    /* Dashboard */
    "نمای کلی سرورها، اتصال‌ها و فعالیت‌ها.": "Overview of servers, connections and activity.",
    "حالت": "Mode",
    "حالت کاری": "Work mode",
    "حالت فعلی": "Current mode",
    "تغییر حالت داده‌ها را پاک نمی‌کند": "Changing mode does not delete data",
    "حالت فعلی را انتخاب کن. تغییر حالت داده‌ای را پاک نمی‌کند.": "Choose the current mode. Changing mode does not delete data.",
    "افزودن سرور": "Add server",
    "افزودن اینباند": "Add inbound",
    "تست همه": "Test all",
    "آمار": "Statistics",
    "اتصال‌ها": "Connections",
    "رویدادها": "Events",
    "سرور ثبت‌شده": "Registered servers",
    "اتصال ساخته‌شده": "Created connections",
    "کاربر ثبت‌شده": "Registered users",
    "رویداد ثبت‌شده": "Recorded events",
    "میزبان پنل": "Panel host",
    "داده واقعی از سروری که پنل روی آن اجرا می‌شود.": "Real data from the server running the panel.",
    "ترافیک شبکه": "Network traffic",
    "نرخ واقعی ارسال/دریافت روی میزبان پنل.": "Real send/receive rate on the panel host.",
    "نمودار ترافیک شبکه": "Network traffic chart",
    "نمودار پس از دریافت چند نمونه از داده واقعی میزبان پر می‌شود.": "The chart fills after a few samples of real host data.",
    "وضعیت سرورها": "Server status",
    "مدیریت سرورها": "Manage servers",
    "فعالیت‌های اخیر": "Recent activity",
    "هنوز سروری ثبت نشده است. با «افزودن سرور» شروع کن.": "No server registered yet. Start with \"Add server\".",
    "هنوز سروری ثبت نشده است": "No server registered yet",
    "Uptime": "Uptime",
    "Load avg": "Load avg",

    /* Storage */
    "وضعیت ذخیره‌سازی": "Storage status",
    "ماندگاری پایگاه داده و کلید رمزنگاری.": "Database and encryption key persistence.",
    "تأییدشده": "Verified",
    "تأییدنشده": "Unverified",
    "مشکل": "Problem",
    "منبع کلید": "Key source",
    "متغیر محیطی": "Environment variable",
    "فایل محلی": "Local file",
    "تولیدشده": "Generated",
    "پوشه داده": "Data folder",
    "قابل نوشتن": "Writable",
    "غیرقابل نوشتن": "Not writable",
    "پایگاه داده": "Database",
    "موجود": "Exists",
    "جدید": "New",
    "کلید از متغیر محیطی خوانده می‌شود و در بازاستقرار باقی می‌ماند.": "The key is read from the environment and survives redeployments.",
    "ذخیره‌سازی مشکل دارد. قبل از ادامه، پوشه داده و کلید را بررسی کن.": "Storage has a problem. Check the data folder and key before you continue.",
    "کلید در فایل محلی ذخیره شده است. برای ماندگاری، یک ولوم پایدار متصل کن.": "The key is stored in a local file. Attach a persistent volume to keep it.",
    "کلید به‌صورت محلی ساخته شد. برای ماندگاری، یک ولوم پایدار متصل کن.": "The key was generated locally. Attach a persistent volume to keep it.",
    "اطلاعات ذخیره‌سازی در دسترس نیست.": "Storage information is unavailable.",
    "حساب پیش‌فرض ناامن شناسایی شد": "Unsafe default account found",
    "حساب admin با رمز admin هنوز فعال است. همین حالا از تنظیمات رمز عبور را تغییر بده.": "The admin account still uses the admin password. Change it in Settings now.",
    "رفتن به تنظیمات": "Go to settings",
    "وضعیت ذخیره‌سازی مشکل دارد": "Storage status has a problem",
    "پوشه داده قابل نوشتن نیست یا کلید رمزنگاری با پایگاه داده هم‌خوان نیست. داده‌ها ممکن است از بین بروند.": "The data folder is not writable or the encryption key does not match the database. Data may be lost.",
    "بررسی دوباره": "Check again",
    "ماندگاری داده تأییدنشده است": "Data persistence is unverified",
    "کلید رمزنگاری در فایل محلی است. برای حفظ داده‌ها بعد از بازاستقرار، یک ولوم پایدار متصل کن و کلید را جدا نگه دار.": "The encryption key is in a local file. Attach a persistent volume and keep the key separate to keep data after redeployments.",

    /* Backup and version */
    "بکاپ و نسخه": "Backup and version",
    "نسخه پنل و آخرین بکاپ محلی.": "Panel version and latest local backup.",
    "نسخه برنامه": "App version",
    "آخرین بکاپ": "Latest backup",
    "حجم بکاپ": "Backup size",
    "تعداد بکاپ‌ها": "Backup count",
    "بکاپی ثبت نشده است.": "No backup recorded yet.",
    "بکاپ‌ها با اسکریپت backup.mjs و دستور VACUUM INTO ساخته می‌شوند.": "Backups are created with the backup.mjs script and SQLite VACUUM INTO.",
    "اطلاعات نسخه و بکاپ در دسترس نیست.": "Version and backup information is unavailable.",

    /* User statistics */
    "آمار کاربران": "User statistics",
    "محاسبه‌شده از داده واقعی کاربران پنل.": "Calculated from real panel user data.",
    "کاربری وجود ندارد.": "No users yet.",
    "کاربران فعال": "Active users",
    "نزدیک به اتمام": "Near limit",
    "غیرفعال یا منقضی": "Disabled or expired",
    "مجموع کاربران": "Total users",
    "نمودار وضعیت کاربران": "User status chart",

    /* States */
    "بارگذاری داده‌ها ممکن نشد.": "Could not load data.",
    "بارگذاری سرورها ممکن نشد.": "Could not load servers.",
    "بارگذاری اینباندها ممکن نشد.": "Could not load inbounds.",
    "بارگذاری کاربران ممکن نشد.": "Could not load users.",
    "بارگذاری رویدادها ممکن نشد.": "Could not load activity.",
    "بارگذاری لاگ‌ها ممکن نشد.": "Could not load logs.",
    "داده‌های میزبان در دسترس نیست.": "Host data is unavailable.",
    "هنوز رویدادی ثبت نشده است.": "No events recorded yet.",

    /* Inbounds */
    "ساخت، ویرایش، حذف و روشن/خاموش کردن اتصال‌ها.": "Create, edit, delete and toggle connections.",
    "افزودن اینباند": "Add inbound",
    "ساخت اتصال": "Create connection",
    "ویرایش اتصال": "Edit connection",
    "حذف اتصال": "Delete connection",
    "ورودی‌های ستاره‌دار الزامی است.": "Fields marked with * are required.",
    "سرور": "Server",
    "برچسب": "Tag",
    "برچسب اتصال": "Connection tag",
    "پورت": "Port",
    "SNI (دامنه REALITY)": "SNI (REALITY domain)",
    "افزودن": "Add",
    "انصراف از ویرایش": "Cancel edit",
    "ذخیره تغییرات": "Save changes",
    "لیست اینباندها": "Inbound list",
    "اعمال روی سرور": "Apply to server",
    "هنوز اینباندی ساخته نشده است.": "No inbound created yet.",
    "هنوز اینباندی ساخته نشده است. اول از صفحه اینباندها یکی بساز.": "No inbound yet. Create one in the Inbounds page first.",
    "اول یک سرور ثبت و انتخاب کن.": "Register and select a server first.",
    "اول یک سرور انتخاب کن.": "Select a server first.",
    "اول یک اینباند انتخاب کن.": "Select an inbound first.",
    "برچسب و پورت را پر کن.": "Fill in tag and port.",
    "پورت باید عددی بین ۱ تا ۶۵۵۳۵ باشد.": "Port must be a number between 1 and 65535.",
    "پورت SSH باید عددی بین ۱ تا ۶۵۵۳۵ باشد.": "SSH port must be a number between 1 and 65535.",
    "فعال": "Active",
    "غیرفعال": "Inactive",
    "غیرفعال کن": "Disable",
    "فعال کن": "Enable",
    "ویرایش": "Edit",
    "حذف": "Delete",
    "قفل AUTO": "AUTO locked",
    "فقط در PRO": "PRO only",
    "پروتکل": "Protocol",
    "حالت": "Mode",
    "لینک اتصال": "Connection link",
    "لینک": "Link",
    "کپی لینک": "Copy link",
    "کپی لینک اتصال": "Copy connection link",
    "کپی لینک اشتراک": "Copy subscription link",
    "اتصال فعال شد.": "Connection enabled.",
    "اتصال غیرفعال شد.": "Connection disabled.",
    "اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.": "Connection deleted. Apply config to remove it from server.",
    "اتصال ساخته شد. حالا کانفیگ را روی سرور اعمال کن.": "Connection created. Now apply config to server.",
    "اتصال ویرایش شد. برای اعمال، کانفیگ را روی سرور اعمال کن.": "Connection edited. Apply config to server.",
    "برای حذف از سرور، کانفیگ را اعمال کن.": "Apply config to remove it from the server.",
    "این کار قابل بازگشت نیست.": "This cannot be undone.",
    "اتصال «": "Connection \"",
    "» از پنل حذف شود؟": "\" be deleted from the panel?",
    "در حال اعمال…": "Applying…",
    "کانفیگ روی سرور اعمال شد (": "Config applied to server (",
    " اتصال).": " connections).",
    "اعمال کانفیگ انجام نشد.": "Config apply did not run.",
    "اتصال پیدا نشد.": "Connection not found.",
    "سرور پیدا نشد.": "Server not found.",
    "برای مدیریت دستی اتصال‌ها حالت کاری را روی PRO بگذار.": "Set work mode to PRO to manage connections manually.",
    "اعمال دستی کانفیگ روی سرور فقط در حالت PRO فعال است.": "Manual config apply on the server is only available in PRO mode.",

    /* Servers */
    "ثبت و تست اتصال SSH به سرورها.": "Register and test SSH connections to servers.",
    "لیست سرورها": "Server list",
    "هنوز سروری ثبت نشده است.": "No server registered yet.",
    "فقط سرورهایی را ثبت کن که مالک آن هستی یا اجازه مدیریت آن را داری.": "Only register servers you own or are allowed to manage.",
    "نوع سرور": "Server type",
    "سرور SSH (راه دور)": "Remote SSH server",
    "این میزبان (محلی)": "This host (local)",
    "دامنه یا IP عمومی (اختیاری)": "Public domain or IP (optional)",
    "میزبان محلی بدون SSH و systemd مدیریت می‌شود و Xray در همین سرویس اجرا می‌شود. اگر آدرس عمومی خالی باشد، دامنه پنل یا 127.0.0.1 استفاده می‌شود.": "The local host is managed without SSH or systemd and Xray runs inside this service. If the public address is empty, the panel domain or 127.0.0.1 is used.",
    "پورت عمومی (اختیاری)": "Public port (optional)",
    "اگر TCP Proxy پلتفرم پورت بیرونی متفاوتی از پورت داخلی Xray می‌دهد، آن را در پورت عمومی وارد کن.": "If the platform TCP Proxy exposes a public port different from the internal Xray port, enter it as the public port.",
    "پورت عمومی باید عددی بین ۱ تا ۶۵۵۳۵ باشد.": "Public port must be a number between 1 and 65535.",
    "محلی": "Local",
    "نوع مدیریت": "Management type",
    "میزبان محلی بدون SSH": "Local host without SSH",
    "میزبان محلی ثبت شد.": "Local host registered.",
    "نوع اتصال باید ssh یا local باشد.": "Server type must be ssh or local.",
    "مدیریت Xray محلی غیرفعال است. متغیر TERMINAL_LOCAL_XRAY=1 را روی سرویس تنظیم کن.": "Local Xray management is disabled. Set TERMINAL_LOCAL_XRAY=1 on the service.",
    "این سرور یک میزبان محلی نیست.": "This server is not a local host.",
    "عملیات این سرور محلی در حال اجراست.": "An operation for this local server is already running.",
    "خطای اجرای محلی رخ داد.": "Local execution failed.",
    "پیکربندی Xray پیدا نشد.": "Xray configuration was not found.",
    "باینری Xray پیدا نشد.": "Xray binary was not found.",
    "اجرای Xray ممکن نشد.": "Could not start Xray.",
    "پروسه Xray اجرا نشد.": "The Xray process did not start.",
    "شناسه سرور درست نیست.": "Server ID is invalid.",
    "نام سرور": "Server name",
    "مثلاً سرور فرانکفورت": "e.g. Frankfurt server",
    "آدرس یا IP": "Address or IP",
    "پورت SSH": "SSH port",
    "کاربر SSH": "SSH user",
    "روش ورود": "Login method",
    "رمز SSH": "SSH password",
    "کلید خصوصی": "Private key",
    "کلید خصوصی SSH": "SSH private key",
    "رمز یا کلید فقط رمزنگاری‌شده در پایگاه داده ذخیره می‌شود و دیگر نمایش داده نمی‌شود.": "The secret is stored encrypted and never shown again.",
    "ثبت سرور": "Register server",
    "سرور ثبت شد و اطلاعات محرمانه رمزنگاری شد.": "Server registered and secrets encrypted.",
    "تست اتصال": "Test connection",
    "تست": "Test",
    "تست اتصال موفق": "Connection test passed",
    "تست اتصال ناموفق": "Connection test failed",
    "اتصال مسدود شد": "Connection blocked",
    "در حال تست…": "Testing…",
    "در حال تست ": "Testing ",
    " سرور…": " servers…",
    "اتصال برقرار شد (": "Connection established (",
    " میلی‌ثانیه).": " ms).",
    "تست اتصال انجام نشد.": "Connection test did not run.",
    "تست همه انجام شد.": "Test all done.",
    "سروری برای تست نیست.": "No server to test.",
    "در انتظار اتصال": "Pending connection",
    "متصل": "Connected",
    "خطا در اتصال": "Connection error",
    "احراز هویت رد شد": "Authentication rejected",
    "ثبت کلید میزبان": "Host key trusted",
    "راه‌اندازی AUTO": "AUTO setup",
    "AUTO فعال": "AUTO active",
    "خطا در راه‌اندازی AUTO": "AUTO setup failed",
    "Xray نصب شد و اتصال AUTO ساخته شد.": "Xray installed and AUTO connection created.",
    "راه‌اندازی AUTO انجام نشد.": "AUTO setup did not run.",
    "در حال راه‌اندازی…": "Setting up…",
    "اعمال کانفیگ Xray": "Apply Xray config",
    "خطا در اعمال کانفیگ": "Config apply failed",
    "آخرین تست": "Last test",
    "تست نشده": "Not tested",
    "آدرس سرور یا IP": "Server address or IP",
    "آدرس سرور درست نیست.": "Server address is not valid.",
    "آدرس سرور درست نیست. فقط نام دامنه یا IP را بنویس.": "Server address is not valid. Enter only a domain name or IP.",
    "نام سرور لازم است و حداکثر ۸۰ نویسه است.": "Server name is required and can be at most 80 characters.",
    "نام کاربری SSH درست نیست.": "SSH username is not valid.",
    "روش ورود باید رمز یا کلید خصوصی باشد.": "Login method must be a password or private key.",
    "کلید خصوصی SSH لازم است.": "SSH private key is required.",
    "رمز SSH لازم است.": "SSH password is required.",
    "فرمت کلید خصوصی SSH درست نیست.": "SSH private key format is not valid.",

    /* Users */
    "ساخت و مدیریت کاربران، حجم، انقضا و لینک‌ها.": "Create and manage users, volume, expiry and links.",
    "کاربر جدید": "New user",
    "جستجوی نام، اینباند یا سرور…": "Search name, inbound or server…",
    "جستجوی کاربر": "Search users",
    "هنوز کاربری ساخته نشده است.": "No user created yet.",
    "کاربری پیدا نشد.": "No user found.",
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
    "ساخت کاربر": "Create user",
    "حجم مصرفی": "Used volume",
    "نامحدود": "Unlimited",
    "بدون انقضا": "No expiry",
    "منقضی شده": "Expired",
    "اتمام حجم": "Quota used",
    "کمتر از ۱ روز مانده": "Less than 1 day left",
    "لینک اشتراک": "Subscription link",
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
    "تاریخ انقضا درست نیست.": "Expiry date is not valid.",
    "QR لینک اشتراک": "Subscription link QR",
    "این QR را کاربر با برنامه خود اسکن کند.": "The user scans this QR with their app.",
    "لینک اشتراک کپی شد. آن را محرمانه نگه دار.": "Subscription link copied. Keep it secret.",
    "لینک اتصال کپی شد. آن را محرمانه نگه دار.": "Connection link copied. Keep it secret.",
    "کپی لینک ممکن نشد. لینک را دستی انتخاب و کپی کن.": "Could not copy link. Select and copy it manually.",
    "کپی ممکن نشد.": "Copy failed.",
    "حذف کاربر": "Delete user",
    "غیرفعال‌سازی خودکار کاربر": "Auto disable user",
    "کاربر «": "User \"",
    "» حذف شود؟": "\" be deleted?",
    "ریست ترافیک «": "Reset traffic for \"",
    "» انجام شود؟": "\"?",
    "شمارنده هسته در اولین اتصال صفر می‌شود.": "The core counter resets on the next sync.",
    "کاربر غیرفعال است.": "User is disabled.",
    "این کاربر منقضی شده است.": "This user is expired.",
    "حجم این کاربر تمام شده است.": "This user quota is used up.",
    "کاربر فعال است.": "User is active.",
    "بدون محدودیت": "No limit",

    /* Logs */
    "فعالیت‌های اخیر سیستم.": "Recent system activity.",
    "زمان": "Time",
    "کاربر": "User",
    "عملیات": "Actions",
    "هدف": "Target",
    "IP": "IP",
    "۵۰ رویداد آخر نمایش داده می‌شود.": "The latest 50 events are shown.",
    "ایجاد حساب مدیر": "Admin account created",
    "تلاش ناموفق ورود": "Failed sign-in attempt",
    "تغییر رمز عبور": "Change password",
    "تغییر نام کاربری": "Change username",
    "ساخت کاربر": "Create user",
    "ویرایش کاربر": "Edit user",
    "حذف کاربر": "Delete user",
    "ریست ترافیک": "Reset traffic",
    "تغییر حالت کاری": "Change work mode",
    "ثبت سرور": "Register server",

    /* Settings */
    "رمز عبور فعلی": "Current password",
    "نام کاربری جدید": "New username",
    "رمز عبور جدید": "New password",
    "تکرار رمز عبور جدید": "Repeat new password",
    "نام کاربری تغییر کرد.": "Username changed.",
    "رمز عبور تغییر کرد.": "Password changed.",
    "رمز عبور جدید و تکرار آن یکسان نیست.": "New password and repeat do not match.",
    "نام کاربری حساب مدیر.": "Admin account username.",
    "رمز عبور حساب مدیر.": "Admin account password.",
    "حالت کاری به ": "Work mode changed to ",
    " تغییر کرد.": ".",
    "حالت کاری، زبان، ظاهر و امنیت حساب مدیر.": "Work mode, language, appearance and admin account security.",
    "درباره پنل": "About panel",
    "نسخه نصب‌شده و وضعیت ذخیره‌سازی.": "Installed version and storage status.",
    "حالت باید auto یا pro باشد.": "Mode must be auto or pro.",

    /* Logs pagination and filters */
    "فیلتر لاگ‌ها": "Log filters",
    "دسته‌بندی": "Category",
    "همه دسته‌ها": "All categories",
    "احراز هویت": "Authentication",
    "بکاپ": "Backup",
    "از تاریخ": "From date",
    "تا تاریخ": "To date",
    "تعداد در صفحه": "Rows per page",
    "اعمال فیلتر": "Apply filter",
    "پاک کردن فیلتر": "Clear filter",
    "صفحه قبل": "Previous page",
    "صفحه بعد": "Next page",
    "رویدادی با این فیلترها پیدا نشد.": "No events match these filters.",

    /* Backup management */
    "مدیریت بکاپ": "Backup management",
    "ساخت بکاپ جدید، بررسی سلامت بکاپ‌ها و راهنمای بازگردانی.": "Create a new backup, check backup health and read restore guidance.",
    "ساخت بکاپ": "Create backup",
    "بررسی سلامت بکاپ": "Validate backup",
    "بکاپ‌ها در data/backups ذخیره می‌شوند و از طریق پنل قابل دانلود عمومی نیستند. برای بازگردانی، پنل را متوقف کن و اسکریپت panel/scripts/restore.mjs را اجرا کن. راهنما: docs/RESTORE.md": "Backups are stored in data/backups and are not publicly downloadable through the panel. To restore, stop the panel and run panel/scripts/restore.mjs. Guide: docs/RESTORE.md",
    "بارگذاری بکاپ‌ها ممکن نشد.": "Could not load backups.",
    "هنوز بکاپی ساخته نشده است.": "No backups yet.",
    "بررسی نشده": "Not checked",
    "بررسی سلامت": "Validate",
    "در حال بررسی…": "Checking…",
    "سالم": "Healthy",
    "خراب": "Corrupt",
    "بکاپ سالم است.": "The backup is healthy.",
    "بکاپ سالم نیست.": "The backup is not healthy.",
    "از پایگاه داده فعلی یک بکاپ کامل ساخته شود؟": "Create a full backup of the current database?",
    "در حال ساخت…": "Creating…",
    "بکاپ ساخته شد.": "Backup created.",

    /* About */
    "نام برنامه": "Application name",
    "منطقه زمانی دستگاه": "Device time zone",
    "قالب تاریخ و ساعت": "Date and time format",
    "وضعیت Xray محلی": "Local Xray status",
    "پورت پیش‌فرض Xray": "Local Xray default port",
    "باینری Xray": "Local Xray binary",
    "نصب است": "Installed",
    "نصب نیست": "Not installed",
    "در حال اجرا": "Running",
    "متوقف": "Stopped",
    "پروسه Xray": "Local Xray process",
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

  function translateValue(base, lang) {
    if (!base) return base;
    const trimmed = base.trim();
    if (!trimmed) return base;
    if (lang === "en") {
      const replacement = EN[trimmed] !== undefined ? EN[trimmed] : trimmed;
      return base.split(trimmed).join(replacement);
    }
    const replacement = REVERSE[trimmed] !== undefined ? REVERSE[trimmed] : trimmed;
    return base.split(trimmed).join(replacement);
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    if (!BASE_TEXT.has(node)) BASE_TEXT.set(node, node.nodeValue);
    const base = BASE_TEXT.get(node);
    if (!base) return;
    node.nodeValue = translateValue(base, currentLang());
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
      el.setAttribute(attr, translateValue(base, currentLang()));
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

  function updatePasswordToggleLabels() {
    document.querySelectorAll("[data-toggle-password]").forEach(function (btn) {
      const pressed = btn.getAttribute("aria-pressed") === "true";
      const label = pressed ? "پنهان کردن رمز عبور" : "نمایش رمز عبور";
      btn.setAttribute("aria-label", currentLang() === "en" ? EN[label] : label);
    });
  }

  function setLang(lang) {
    const normalized = lang === "en" ? "en" : "fa";
    safeSet(STORAGE_KEY, normalized);
    document.documentElement.lang = normalized;
    document.documentElement.dir = normalized === "en" ? "ltr" : "rtl";
    if (BASE_TITLE) {
      document.title = normalized === "en" ? (EN[BASE_TITLE] || BASE_TITLE) : (REVERSE[BASE_TITLE] || BASE_TITLE);
    }
    translateTree(document.documentElement);
    updateLangControls();
    updateThemeControls();
    updatePasswordToggleLabels();
    try { window.dispatchEvent(new CustomEvent("terminal:lang", { detail: { lang: normalized } })); } catch (e) { /* ignore */ }
  }

  function bindPasswordToggle(btn) {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    btn.addEventListener("click", function () {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", show ? "true" : "false");
      const label = show ? "پنهان کردن رمز عبور" : "نمایش رمز عبور";
      btn.setAttribute("aria-label", currentLang() === "en" ? EN[label] : label);
    });
  }

  function initToggles() {
    document.querySelectorAll(".lang-toggle button").forEach(function (btn) {
      btn.addEventListener("click", function () { setLang(btn.dataset.lang); });
    });
    document.querySelectorAll("[data-lang-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () { setLang(currentLang() === "fa" ? "en" : "fa"); });
    });
    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () { cycleTheme(); });
    });
    document.querySelectorAll("[data-theme-option]").forEach(function (btn) {
      btn.addEventListener("click", function () { applyTheme(btn.dataset.themeOption, true); });
    });
    document.querySelectorAll("[data-toggle-password]").forEach(bindPasswordToggle);
  }

  window.t = function (s) {
    if (s === undefined || s === null) return s;
    const key = String(s);
    if (currentLang() === "en") return EN[key] !== undefined ? EN[key] : key;
    return REVERSE[key] !== undefined ? REVERSE[key] : key;
  };
  window.currentLang = currentLang;
  window.setLang = setLang;
  window.currentTheme = themePref;
  window.applyTheme = applyTheme;
  window.cycleTheme = cycleTheme;

  // Apply theme and text direction before first paint to avoid a wrong-theme flash.
  document.documentElement.lang = currentLang();
  document.documentElement.dir = currentLang() === "en" ? "ltr" : "rtl";
  applyTheme(themePref(), false);

  if (lightQuery) {
    const onSchemeChange = function () { if (themePref() === "system") applyTheme("system", false); };
    if (lightQuery.addEventListener) lightQuery.addEventListener("change", onSchemeChange);
    else if (lightQuery.addListener) lightQuery.addListener(onSchemeChange);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initToggles();
    applyTheme(themePref(), false);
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
