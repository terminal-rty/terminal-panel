/**
 * TERMINAL — page logic.
 *
 * - Shows the built-in starter list right away.
 * - "Search" calls /api/search (the serverless function).
 * - Draws the results as cards, with filters, a text search and "copy list".
 * - Supports Persian/English UI via a toggle (stored in localStorage).
 */
(function () {
  "use strict";

  /* ---------- Config ---------- */

  var STARTERS = Array.isArray(window.STARTER_PROVIDERS) ? window.STARTER_PROVIDERS : [];

  var ALLOWED_TONES = ["green", "blue", "violet", "amber", "red", "cyan", "slate"];

  /* ---------- Language ---------- */

  var LANG_KEY = "fvph_lang";
  var state = {
    providers: [],
    filter: "all",
    query: "",
    loading: false,
    updatedAt: null,
    lang: "fa",
    pageSize: 20,
    shown: 20,
    expanded: new Set(),
    liveRaf: null,
    liveValue: 0,
  };

  try {
    var saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "fa") state.lang = saved;
  } catch (e) {
    /* ignore */
  }

  function isFa() {
    return state.lang === "fa";
  }

  /* ---------- i18n strings ---------- */

  var I18N = {
    kicker: { fa: "جستجوی زنده در وب", en: "Live web search" },
    tagline: { fa: "سرور ابری رایگان و ارزان را پیدا کن.", en: "Find free and cheap cloud servers." },
    lead: {
      fa: "تست رایگان، سرور یک‌ساعته، سرور یک‌دلاری، پلن‌های ۱ گیگ رم و اعتبار رایگان بدون کارت بانکی. یک دکمه بزن؛ ما وب را می‌گردیم و همه را یک‌جا نشان می‌دهیم.",
      en: "Free trials, one-hour servers, one-dollar servers, 1GB RAM plans and free credit without a credit card. One click; we search the web and show them all in one place.",
    },
    termTitle: { fa: "ترمینال — شکارچی سرور", en: "Terminal — VPS Hunter" },
    termCmd: { fa: "جستجو برای سرور رایگان بدون کارت بانکی", en: "Search for free VPS without credit card" },
    termLine2: {
      fa: function (n) { return "در حال گشتن در وب… " + n + " پیشنهاد پیدا شد"; },
      en: function (n) { return "Searching the web… " + n + " offers found"; },
    },
    searchBtn: { fa: "جستجو کن", en: "Search" },
    stopBtn: { fa: "توقف", en: "Stop" },
    foundSoFar: { fa: "سایت پیدا شد", en: "sites found" },
    searching: { fa: "در حال جستجو…", en: "Searching…" },
    ctaHint: { fa: "با یک کلیک، وب را برای پیشنهادهای رایگان می‌گردیم.", en: "One click searches the web for free offers." },
    statTotal: { fa: "پیشنهاد", en: "Offers" },
    statNoCard: { fa: "بدون کارت بانکی", en: "No credit card" },
    statUpdated: { fa: "آخرین به‌روزرسانی", en: "Last updated" },
    statBase: { fa: "لیست پایه", en: "Starter list" },
    filterPlaceholder: {
      fa: "جستجو در نتایج (مثلاً Oracle، ۱ گیگ رم، تست رایگان)",
      en: "Search results (e.g. Oracle, 1GB RAM, free trial)",
    },
    copyBtn: { fa: "کپی لیست", en: "Copy list" },
    copyTitle: { fa: "کپی کردن لیست پیشنهادها", en: "Copy the list of offers" },
    chips: {
      all: { fa: "همه", en: "All" },
      "no-cc": { fa: "بدون کارت بانکی", en: "No credit card" },
      forever: { fa: "همیشه رایگان", en: "Always free" },
      trial: { fa: "فقط تستی", en: "Trials only" },
      cheap: { fa: "زیر ۱ دلار", en: "Under $1" },
    },
    resultCount: {
      fa: function (a, b) { return "نمایش " + faNum(a) + " از " + faNum(b) + " پیشنهاد"; },
      en: function (a, b) { return "Showing " + a + " of " + b + " offers"; },
    },
    controlsNote: { fa: "پیشنهادها به‌صورت خودکار از وب جمع می‌شوند", en: "Offers are gathered from the web automatically" },
    emptyTitle: { fa: "چیزی پیدا نشد", en: "Nothing found" },
    emptyFilter: {
      fa: "با این فیلتر یا عبارت جستجو پیشنهادی پیدا نشد. فیلتر را عوض کن یا دکمه «جستجو کن» را بزن.",
      en: "No offers match this filter or search. Change the filter or press Search.",
    },
    emptyNone: {
      fa: "هنوز پیشنهادی نداریم. یک بار دکمه «جستجو کن» را بزن.",
      en: "No offers yet. Press the Search button once.",
    },
    resetBtn: { fa: "پاک کردن فیلترها", en: "Clear filters" },
    warningStrong: {
      fa: "همیشه پیشنهادها را خودت بررسی کن؛ بعضی از سایت‌های سرور رایگان می‌توانند کلاهبرداری باشند.",
      en: "Always check offers yourself; some free-server sites can be scams.",
    },
    warningSub: {
      fa: "قبل از ثبت‌نام، شرایط سایت را بخوان و هیچ‌وقت رمز یا پول به کسی نفرست.",
      en: "Read the site's terms before signing up and never send passwords or money to anyone.",
    },
    footer1: {
      fa: "TERMINAL — پیشنهادهای زنده از جستجوی وب + یک لیست پایه از سرویس‌دهنده‌های شناخته‌شده.",
      en: "TERMINAL — live offers from web search + a starter list of known providers.",
    },
    footer2: {
      fa: "قیمت‌ها و شرایط را همیشه در سایت خود سرویس‌دهنده بررسی کن. این صفحه به هیچ‌کدام از این سرویس‌ها وابسته نیست.",
      en: "Always check prices and terms on the provider's own site. This page is not affiliated with any of them.",
    },
    sourceWeb: { fa: "نتیجه جستجو", en: "Search result" },
    sourceStarter: { fa: "لیست پایه", en: "Starter list" },
    unverified: { fa: "تأییدنشده", en: "Unverified" },
    lastChecked: { fa: "آخرین بررسی", en: "Last checked" },
    loadMore: { fa: "بارگذاری بیشتر", en: "Load more" },
    visit: { fa: "مشاهده سایت", en: "Visit site" },
    noList: { fa: "لیستی برای کپی وجود ندارد", en: "No list to copy" },
    copied: { fa: "کپی شد ✓", en: "Copied ✓" },
    copyFail: { fa: "کپی ناموفق بود. لطفاً دوباره تلاش کن.", en: "Copy failed. Please try again." },
    searchingWeb: { fa: "در حال جستجوی وب…", en: "Searching the web…" },
    gateTitle: {
      fa: "برای استفاده از سایت، ابتدا باید عضو کانال تلگرام ما شوید.",
      en: "To use this site, you must first join our Telegram channel.",
    },
    gateSub: {
      fa: "عضو شوید و سپس «عضو شدم» را بزنید.",
      en: "Join the channel, then press \"I joined\".",
    },
    gateJoin: { fa: "عضویت در کانال", en: "Join the channel" },
    gateConfirm: { fa: "عضو شدم", en: "I joined" },
    tutorialTitle: { fa: "ویدیوی آموزشی", en: "Tutorial video" },
    tutorialDesc: { fa: "نحوه استفاده از سایت را در این ویدیو ببینید.", en: "Watch this video to learn how to use the site." },
    tutorialDownload: { fa: "دانلود ویدیو", en: "Download video" },
  };

  function t(key) {
    var entry = I18N[key];
    if (!entry) return key;
    var val = isFa() ? entry.fa : entry.en;
    return typeof val === "function" ? val : val;
  }

  function tFn(key) {
    return I18N[key][isFa() ? "fa" : "en"];
  }

  function loadingSteps() {
    if (isFa()) {
      return [
        "جستجوی «سرور رایگان بدون کارت بانکی»…",
        "بررسی «سرور رایگان با ۱ گیگ رم»…",
        "گشتن دنبال «تست رایگان سرور ابری»…",
        "بررسی «سرور ارزان زیر ۱ دلار»…",
        "جستجوی «پلن رایگان سرور ابری»…",
        "پاک‌سازی و حذف نتایج تکراری…",
      ];
    }
    return [
      "Searching \"free VPS without credit card\"…",
      "Checking \"free server with 1GB RAM\"…",
      "Looking for \"free cloud server trial\"…",
      "Checking \"cheap server under $1\"…",
      "Searching \"free cloud server plan\"…",
      "Cleaning up duplicate results…",
    ];
  }

  /* ---------- Persian translation for live (English) text ---------- */

  var FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  var HAS_PERSIAN = /[\u0600-\u06FF]/;
  var HAS_LATIN = /[A-Za-z]/;

  function faDigits(value) {
    return String(value).replace(/\d/g, function (d) {
      return FA_DIGITS[+d];
    });
  }

  function faNumText(value) {
    return faDigits(String(value)).replace(".", "٫");
  }

  /** Persian digits -> English digits, so "1" also finds "۱". */
  function asciiDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, function (d) {
        return String(d.charCodeAt(0) - 1776);
      })
      .replace(/[٠-٩]/g, function (d) {
        return String(d.charCodeAt(0) - 1632);
      });
  }

  var UNITS_FA = {
    hour: "ساعت", hours: "ساعت", hr: "ساعت", hrs: "ساعت",
    day: "روز", days: "روز",
    month: "ماه", months: "ماه", mo: "ماه",
  };

  function faUnit(unit) {
    return UNITS_FA[String(unit || "").toLowerCase()] || "";
  }

  /* Exact badge labels that need no pattern work. */
  var BADGE_WORDS = {
    "no credit card": "بدون کارت بانکی",
    "no card": "بدون کارت بانکی",
    "no cc": "بدون کارت بانکی",
    "card required": "نیاز به کارت بانکی",
    "credit card required": "نیاز به کارت بانکی",
    "free forever": "همیشه رایگان",
    "always free": "همیشه رایگان",
    "free trial": "تست رایگان",
    "trial": "تست رایگان",
    "free credits": "اعتبار رایگان",
    "free credit": "اعتبار رایگان",
    "check region": "شرایط را در منطقه خود بررسی کن",
  };

  /** Turn one English badge label into Persian. Unknown labels stay as they are. */
  function translateBadge(label) {
    var text = String(label == null ? "" : label).trim().replace(/\s+/g, " ");
    if (!text) return "";
    if (HAS_PERSIAN.test(text)) return text;

    var key = text.toLowerCase();
    if (BADGE_WORDS[key]) return BADGE_WORDS[key];

    var m;
    if ((m = text.match(/^\$?\s*(\d+(?:\.\d+)?)\s*(?:in\s+)?(?:free\s+)?credits?$/i)))
      return faNumText(m[1]) + " دلار اعتبار";
    if ((m = text.match(/^from\s*\$\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(?:mo|month))?$/i)))
      return "از " + faNumText(m[1]) + " دلار در ماه";
    if ((m = text.match(/^\$\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(?:mo|month))?$/i)))
      return faNumText(m[1]) + " دلار" + (/\/|\bmo|\bmonth/i.test(text) ? " در ماه" : "");
    if ((m = text.match(/^(\d+)\s*h(?:ours?|rs?)?\s*\/\s*(?:mo|month)$/i)))
      return faNumText(m[1]) + " ساعت در ماه";
    if ((m = text.match(/^(\d+(?:\.\d+)?)\s*(?:gb|gigabytes?)\s*(?:of\s+)?(?:ram|memory)$/i)))
      return faNumText(m[1]) + " گیگ رم";
    if ((m = text.match(/^(\d+(?:\.\d+)?)\s*(?:mb|megabytes?)\s*(?:of\s+)?(?:ram|memory)$/i)))
      return faNumText(m[1]) + " مگابایت رم";
    if ((m = text.match(/^(\d+)\s*(?:x\s*)?(?:vcpus?|cpus?|cpu\s+cores?|cores?)$/i)))
      return faNumText(m[1]) + " هسته پردازنده";
    if ((m = text.match(/^(\d+(?:\.\d+)?)\s*(?:gb|gigabytes?)\s*(?:of\s+)?(?:ssd|nvme|disk|storage|space)$/i)))
      return faNumText(m[1]) + " گیگ دیسک";
    if ((m = text.match(/^(\d+(?:\.\d+)?)\s*(?:tb|terabytes?)\s*(?:of\s+)?(?:ssd|nvme|disk|storage|space)$/i)))
      return faNumText(m[1]) + " ترابایت دیسک";
    if ((m = text.match(/^(\d+(?:\.\d+)?)\s*gb\s*ram\s*plans?$/i)))
      return "پلن‌های " + faNumText(m[1]) + " گیگ رم";
    if ((m = text.match(/^(\d+)\s*(?:-|to)\s*(\d+)\s*(hours?|hrs?|days?|months?)$/i)) && faUnit(m[3]))
      return faNumText(m[1]) + " تا " + faNumText(m[2]) + " " + faUnit(m[3]);
    if ((m = text.match(/^(\d+)\s*(hours?|hrs?|days?|months?|mo)$/i)) && faUnit(m[2]))
      return faNumText(m[1]) + " " + faUnit(m[2]);

    return text;
  }

  /* Common English description phrases -> Persian. */
  var SUMMARY_RULES = [
    [/\b(?:no|without)\s+(?:a\s+)?(?:credit\s+|debit\s+)?card(?:\s+required)?\b/gi, "بدون کارت بانکی"],
    [/\b(?:credit|debit)\s+card\s+(?:is\s+)?(?:required|needed|mandatory)\b|\bcard\s+required\b/gi, "نیاز به کارت بانکی"],
    [/\b(?:always[\s-]?free|free\s+forever|forever[\s-]?free|permanently\s+free|free\s+for\s+life)\b/gi, "همیشه رایگان"],
    [/\bfree\s+trial\b|\bfree\s+tier\b/gi, "تست رایگان"],
    [/\$\s?(\d+(?:\.\d+)?)\s*(?:in\s+)?(?:free\s+)?credits?\b/gi, "$1 دلار اعتبار"],
    [/\bfree\s+credits?\b/gi, "اعتبار رایگان"],
    [/\bfor\s+(?:a\s+)?(\d+)\s+days?\b/gi, "به مدت $1 روز"],
    [/\bfor\s+(?:a\s+)?(\d+)\s+months?\b/gi, "به مدت $1 ماه"],
    [/\bfor\s+(?:a\s+)?(\d+)\s+hours?\b/gi, "به مدت $1 ساعت"],
    [/\b(\d+(?:\.\d+)?)\s*(?:gb|gigabytes?)\s*(?:of\s+)?(?:ram|memory)\b/gi, "$1 گیگ رم"],
    [/\b(\d+(?:\.\d+)?)\s*(?:mb|megabytes?)\s*(?:of\s+)?(?:ram|memory)\b/gi, "$1 مگابایت رم"],
    [/\b(\d+(?:\.\d+)?)\s*(?:gb|gigabytes?)\s*(?:of\s+)?(?:ssd|nvme|disk|storage|space)\b/gi, "$1 گیگ دیسک"],
    [/\b(\d+(?:\.\d+)?)\s*(?:tb|terabytes?)\s*(?:of\s+)?(?:ssd|nvme|disk|storage|space)\b/gi, "$1 ترابایت دیسک"],
    [/\b(\d+)\s*(?:x\s*)?(?:vcpus?|cpus?|cores?)\b/gi, "$1 هسته پردازنده"],
    [/\b(\d+)\s*hours?\s*(?:per|\/)\s*month\b/gi, "$1 ساعت در ماه"],
    [/\b(\d+)\s*(days?|months?|hours?)\b/gi, function (all, n, unit) {
      var fa = faUnit(unit);
      return fa ? n + " " + fa : all;
    }],
    [/\bper\s+month\b|\/\s*mo(?:nth)?\b|\ba\s+month\b/gi, "در ماه"],
    [/\bfree\b/gi, "رایگان"],
  ];

  function translateSummary(text) {
    var original = String(text == null ? "" : text).trim();
    if (!original) return "";
    if (HAS_PERSIAN.test(original) || !HAS_LATIN.test(original)) return original;

    var out = original.replace(/\s+/g, " ");
    for (var i = 0; i < SUMMARY_RULES.length; i++) {
      out = out.replace(SUMMARY_RULES[i][0], SUMMARY_RULES[i][1]);
    }
    out = out.replace(/\s+([،؛,.!?])/g, "$1").replace(/\s{2,}/g, " ").trim();

    if (!out || HAS_LATIN.test(out)) return original;
    return faDigits(out);
  }

  /* ---------- Translation cache (MyMemory) ---------- */

  var transCache = {};
  try {
    var rawCache = localStorage.getItem("fvph_trans");
    if (rawCache) transCache = JSON.parse(rawCache) || {};
  } catch (e) {
    transCache = {};
  }

  function saveTransCache() {
    try {
      // keep cache small
      var keys = Object.keys(transCache);
      if (keys.length > 500) {
        for (var i = 0; i < keys.length - 500; i++) delete transCache[keys[i]];
      }
      localStorage.setItem("fvph_trans", JSON.stringify(transCache));
    } catch (e) {
      /* ignore */
    }
  }

  async function translateToPersian(text) {
    var original = String(text == null ? "" : text).trim();
    if (!original) return "";
    if (HAS_PERSIAN.test(original)) return original;
    if (!HAS_LATIN.test(original)) return original;
    if (original.length > 480) return original;

    if (transCache[original]) return transCache[original];

    try {
      var url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(original) + "&langpair=en%7Cfa";
      var translateController = typeof AbortController === "function" ? new AbortController() : null;
      var translateTimer = setTimeout(function () { if (translateController) translateController.abort(); }, 2000);
      var res;
      try { res = await fetch(url, translateController ? { signal: translateController.signal } : {}); }
      finally { clearTimeout(translateTimer); }
      if (!res.ok) throw new Error("http");
      var data = await res.json();
      var out = data && data.responseData && data.responseData.translatedText;
      if (out && !/MYMEMORY WARNING/i.test(out)) {
        transCache[original] = out;
        saveTransCache();
        return out;
      }
    } catch (e) {
      /* fall through */
    }
    transCache[original] = original;
    return original;
  }

  async function runWithConcurrency(items, limit, fn) {
    var i = 0;
    async function worker() {
      while (i < items.length) {
        var idx = i++;
        try { await fn(items[idx]); } catch (e) { /* ignore */ }
      }
    }
    var workers = [];
    for (var w = 0; w < Math.min(limit, items.length); w++) workers.push(worker());
    await Promise.all(workers);
  }

  /* ---------- Elements ---------- */

  var el = {
    searchBtn: document.getElementById("searchBtn"),
    btnLabel: document.getElementById("btnLabel"),
    stopBtn: document.getElementById("stopBtn"),
    stopLabel: document.getElementById("stopLabel"),
    bounceBtn: document.getElementById("bounceBtn"),
    bounceLabel: document.getElementById("bounceLabel"),
    status: document.getElementById("searchStatus"),
    grid: document.getElementById("grid"),
    chips: document.getElementById("chips"),
    filterInput: document.getElementById("filterInput"),
    copyBtn: document.getElementById("copyBtn"),
    copyLabel: document.getElementById("copyLabel"),
    alertBox: document.getElementById("alertBox"),
    statTotal: document.getElementById("statTotal"),
    statNoCard: document.getElementById("statNoCard"),
    statUpdated: document.getElementById("statUpdated"),
    resultCount: document.getElementById("resultCount"),
    toast: document.getElementById("toast"),
    langToggle: document.getElementById("langToggle"),
    tgGate: document.getElementById("tgGate"),
    tgGateTitle: document.getElementById("tgGateTitle"),
    tgGateSub: document.getElementById("tgGateSub"),
    tgGateJoinLabel: document.getElementById("tgGateJoinLabel"),
    tgGateConfirm: document.getElementById("tgGateConfirm"),
    tgGateConfirmLabel: document.getElementById("tgGateConfirmLabel"),
    tgGateLang: document.getElementById("tgGateLang"),
    kickerText: document.getElementById("kickerText"),
    tagline: document.getElementById("tagline"),
    lead: document.getElementById("lead"),
    termTitle: document.getElementById("termTitle"),
    termCmd: document.getElementById("termCmd"),
    termLine2: document.getElementById("termLine2"),
    ctaHint: document.getElementById("ctaHint"),
    statLabelTotal: document.getElementById("statLabelTotal"),
    statLabelNoCard: document.getElementById("statLabelNoCard"),
    statLabelUpdated: document.getElementById("statLabelUpdated"),
    controlsNote: document.getElementById("controlsNote"),
    warningStrong: document.getElementById("warningStrong"),
    warningSub: document.getElementById("warningSub"),
    footerLine1: document.getElementById("footerLine1"),
    footerLine2: document.getElementById("footerLine2"),
    tutorialTitle: document.getElementById("tutorialTitle"),
    tutorialDesc: document.getElementById("tutorialDesc"),
    tutorialDownload: document.getElementById("tutorialDownload"),
  };

  /* ---------- Small helpers ---------- */

  function faNum(n) {
    return Number(n).toLocaleString("fa-IR");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Only allow normal web links. */
  function safeUrl(url) {
    try {
      var u = new URL(String(url));
      if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    } catch (e) {
      /* not a valid URL */
    }
    return "";
  }

  function domainOf(p) {
    if (p.domain) return p.domain;
    try {
      return new URL(p.url).hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }

  function initialOf(name) {
    var m = String(name || "").match(/[A-Za-z0-9\u0600-\u06FF]/);
    return m ? m[0].toUpperCase() : "V";
  }

  function formatTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat(isFa() ? "fa-IR" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d);
    } catch (e) {
      return d.toLocaleString();
    }
  }

  function displaySummary(p) {
    if (isFa()) return p.summary;
    return p.summaryEn || p.summary;
  }

  function displayBadge(b) {
    if (isFa()) return b.label;
    return b.labelEn || b.label;
  }

  /** Fill in missing fields, so old or odd data never breaks the page. */
  function normalizeProvider(raw) {
    raw = raw || {};
    var flags = Object.assign(
      { noCreditCard: false, freeForever: false, trialOnly: false, underOneDollar: false },
      raw.flags || {}
    );
    if (raw.creditCard === "none") flags.noCreditCard = true;

    var badges = Array.isArray(raw.badges)
      ? raw.badges
          .filter(function (b) {
            return b && b.label;
          })
          .map(function (b) {
            var label = translateBadge(b.label);
            return {
              label: label,
              labelEn: b.labelEn || b.label,
              tone: ALLOWED_TONES.indexOf(b.tone) >= 0 ? b.tone : "slate",
            };
          })
      : [];

    var persianSummary = translateSummary(raw.summary);
    var englishSummary = raw.summaryEn || raw.summary;

    return {
      name: String(raw.name || "Unknown").slice(0, 60),
      url: safeUrl(raw.url),
      domain: String(raw.domain || ""),
      summary: persianSummary,
      summaryEn: String(englishSummary || ""),
      creditCard: raw.creditCard || "unknown",
      flags: flags,
      badges: badges,
      source: raw.source === "web" ? "web" : "starter",
      verified: raw.verified === true,
      quality: Number(raw.quality) || (raw.source === "web" ? 0 : 100),
      lastChecked: raw.verified === true ? raw.lastChecked || null : null,
    };
  }

  // Count provider identities, not pages, and never let filters alter the total.
  function uniqueProviders(list) {
    var seenDomains = new Set(), seenNames = new Set();
    return list.filter(function (p) {
      if (!p.url) return false;
      var domain = domainOf(p).toLowerCase().replace(/^www\./, "");
      try { domain = new URL(p.url).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) {}
      var parts = domain.split('.');
      var suffix = parts.slice(-2).join('.');
      var twoPart = /^(co\.uk|org\.uk|ac\.uk|com\.au|net\.au|co\.in|com\.br|com\.cn|com\.tw|co\.jp|com\.sg|co\.za|com\.tr|com\.mx|co\.id|com\.hk|com\.my|co\.kr|com\.ar|com\.co)$/.test(suffix);
      if (parts.length > 2) domain = parts.slice(twoPart ? -3 : -2).join('.');
      var name = p.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if ((domain && seenDomains.has(domain)) || (name && seenNames.has(name))) return false;
      if (domain) seenDomains.add(domain);
      if (name) seenNames.add(name);
      return true;
    });
  }

  /* ---------- Filtering ---------- */

  function filteredProviders() {
    return state.providers.filter(function (p) {
      var f = p.flags || {};
      if (state.filter === "no-cc" && !f.noCreditCard) return false;
      if (state.filter === "forever" && !f.freeForever) return false;
      if (state.filter === "trial" && !f.trialOnly) return false;
      if (state.filter === "cheap" && !f.underOneDollar) return false;

      if (state.query) {
        var hay = asciiDigits(
          (
            p.name +
            " " +
            displaySummary(p) +
            " " +
            domainOf(p) +
            " " +
            p.badges
              .map(function (b) {
                return displayBadge(b);
              })
              .join(" ")
          ).toLowerCase()
        );
        if (hay.indexOf(state.query) < 0) return false;
      }
      return true;
    });
  }

  /* ---------- HTML builders ---------- */

  function cardHtml(p, index) {
    var labels = [];
    function tag(fa, en, tone) { labels.push('<span class="badge ' + tone + '">' + escapeHtml(isFa() ? fa : en) + '</span>'); }
    var badgeText = p.badges.map(function (b) { return b.labelEn || b.label; }).join(' ');
    if (p.flags.freeForever) tag('همیشه رایگان', 'ALWAYS FREE', 'green');
    if (p.flags.trialOnly || /free trial/i.test(badgeText)) tag('تست رایگان', 'FREE TRIAL', 'blue');
    if (/credits?/i.test(badgeText)) tag('اعتبار رایگان', 'FREE CREDITS', 'cyan');
    if (p.creditCard === 'none') tag('بدون کارت', 'NO CREDIT CARD', 'green');
    else if (p.creditCard === 'required') tag('کارت لازم است', 'CARD REQUIRED', 'amber');
    if (/RAM|CPU|disk|storage/i.test(badgeText)) tag('منابع محدود', 'LIMITED RESOURCES', 'slate');
    if (/conditions|restrictions|eligib|requirements/i.test(p.summaryEn || '')) tag('شرایط دارد', 'CONDITIONS APPLY', 'slate');
    if (!p.verified) tag('تأییدنشده', 'UNVERIFIED', 'amber');
    function fromBadges(re) {
      var found = p.badges.find(function (b) { return re.test(b.labelEn || b.label); });
      return found ? displayBadge(found) : null;
    }
    var fields = [
      [isFa() ? 'پردازنده' : 'CPU', fromBadges(/\bCPU|cores?/i)],
      [isFa() ? 'رم' : 'RAM', fromBadges(/RAM|memory/i)],
      [isFa() ? 'فضای ذخیره‌سازی' : 'Storage', fromBadges(/disk|storage|SSD|NVMe/i)],
      [isFa() ? 'مدت پلن' : 'Duration', fromBadges(/\b(hours?|days?|months?|forever)\b/i)],
      [isFa() ? 'کارت بانکی' : 'Credit card', p.creditCard === 'none' ? (isFa() ? 'طبق اطلاعات موجود لازم نیست' : 'Reported not required') : p.creditCard === 'required' ? (isFa() ? 'طبق اطلاعات موجود لازم است' : 'Reported required') : null],
      [isFa() ? 'محدودیت‌ها' : 'Restrictions', isFa() ? 'شرایط سایت اصلی را بررسی کنید' : 'Check official terms'],
      [isFa() ? 'آخرین تأیید' : 'Last verified', p.verified && p.lastChecked ? formatTime(p.lastChecked) : null]
    ].filter(function (f) { return f[1]; });
    var key = p.domain || p.url;
    var opened = state.expanded.has(key);
    var rows = fields.map(function (f) { return '<div><dt>' + escapeHtml(f[0]) + '</dt><dd dir="auto">' + escapeHtml(f[1]) + '</dd></div>'; }).join('');
    var favicon = '';
    try { var u = new URL(p.url); if (u.protocol === 'https:') favicon = '<img class="provider-icon" src="' + escapeHtml(u.origin + '/favicon.ico') + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true">'; } catch (e) {}
    return '<article class="provider-item">' +
      '<div class="provider-header"><span class="provider-logo" aria-hidden="true">' + escapeHtml(initialOf(p.name)) + favicon + '</span>' +
      '<div class="provider-name"><h3 dir="auto">' + escapeHtml(p.name) + '</h3><span dir="ltr">' + escapeHtml(domainOf(p)) + '</span></div>' +
      '<div class="provider-tags">' + labels.join('') + '</div>' +
      '<button class="details-toggle" type="button" data-action="details" data-key="' + escapeHtml(key) + '" aria-expanded="' + opened + '" aria-controls="details-' + index + '">' + (isFa() ? 'مشخصات' : 'Details') + ' <span aria-hidden="true">' + (opened ? '−' : '+') + '</span></button></div>' +
      '<div class="provider-details" id="details-' + index + '"' + (opened ? '' : ' hidden') + '>' +
      '<p class="detail-disclaimer">' + (isFa() ? 'اطلاعات زیر از فهرست پایه یا متن نتایج جستجو است و ممکن است قدیمی یا نادرست باشد؛ در سایت اصلی بررسی کنید.' : 'Details are based on the starter list or search snippets and may be outdated or inaccurate; check the official site.') + '</p>' +
      '<dl class="detail-grid">' + rows + '</dl><p class="detail-summary" dir="auto">' + escapeHtml(displaySummary(p)) + '</p>' +
      '<a class="official-link" href="' + escapeHtml(p.url) + '" target="_blank" rel="noopener noreferrer nofollow">' + (isFa() ? 'وب‌سایت ارائه‌دهنده ↗' : 'Provider website ↗') + '</a></div></article>';
  }

  function skeletonHtml() {
    return (
      '<article class="card skeleton" aria-hidden="true">' +
        '<div class="card-top">' +
          '<div class="sk sk-logo"></div>' +
          "<div style=\"flex:1;min-width:0\">" +
            '<div class="sk sk-title"></div>' +
            '<div class="sk sk-domain"></div>' +
          "</div>" +
        "</div>" +
        '<div class="badges">' +
          '<div class="sk sk-pill"></div>' +
          '<div class="sk sk-pill" style="width:58px"></div>' +
          '<div class="sk sk-pill" style="width:90px"></div>' +
        "</div>" +
        '<div class="sk sk-text"></div>' +
        '<div class="sk sk-text"></div>' +
        '<div class="sk sk-text short"></div>' +
        '<div class="sk sk-btn"></div>' +
      "</article>"
    );
  }

  function emptyHtml() {
    var hasFilter = state.filter !== "all" || state.query;
    return (
      '<div class="empty">' +
        '<div class="empty-ic" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
            '<circle cx="11" cy="11" r="7"></circle>' +
            '<path d="M20 20l-3.6-3.6"></path>' +
          "</svg>" +
        "</div>" +
        "<h3>" + tFn("emptyTitle") + "</h3>" +
        "<p>" +
          (hasFilter ? tFn("emptyFilter") : tFn("emptyNone")) +
        "</p>" +
        (hasFilter ? '<button type="button" data-action="reset">' + tFn("resetBtn") + "</button>" : "") +
      "</div>"
    );
  }

  /* ---------- Rendering ---------- */

  function updateStats() {
    var noCard = state.providers.filter(function (p) {
      return p.flags && p.flags.noCreditCard;
    }).length;

    el.statTotal.textContent = isFa() ? faNum(state.providers.length) : String(state.providers.length);
    el.statNoCard.textContent = isFa() ? faNum(noCard) : String(noCard);
    if (el.bounceLabel) el.bounceLabel.textContent = isFa() ? faNum(state.providers.length) : String(state.providers.length);
    if (el.termLine2) el.termLine2.textContent = (isFa() ? 'ارائه‌دهندگان موجود: ' + faNum(state.providers.length) : 'Providers available: ' + state.providers.length);


    if (state.updatedAt) {
      el.statUpdated.textContent = formatTime(state.updatedAt);
      el.statUpdated.title = new Date(state.updatedAt).toLocaleString(isFa() ? "fa-IR" : "en-US");
    } else {
      el.statUpdated.textContent = tFn("statBase");
      el.statUpdated.title = isFa() ? "هنوز جستجویی انجام نشده است" : "No search yet";
    }
  }

  function render() {
    if (state.loading) return; // keep the loading cards on screen

    var list = filteredProviders();

    var rc = tFn("resultCount");
    el.resultCount.textContent = typeof rc === "function" ? rc(list.length, state.providers.length) : rc;

    var visible = list.slice(0, state.shown);
    var html;
    if (!list.length) {
      html = emptyHtml();
    } else {
      html = visible.map(cardHtml).join("");
      if (visible.length < list.length) {
        html += '<div class="load-more-wrap"><button type="button" class="btn-ghost" data-action="loadmore">' + escapeHtml(tFn("loadMore")) + "</button></div>";
      }
    }
    el.grid.innerHTML = html;

    // Highlight the active filter chip
    var chips = el.chips.querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute("data-filter") === state.filter;
      chips[i].classList.toggle("active", on);
      chips[i].setAttribute("aria-pressed", on ? "true" : "false");
    }

    updateStats();
  }

  /* ---------- Messages ---------- */

  var noticeTranslations = [
    ["جستجو بیش از حد طول کشید. نتایج فعلی همچنان نمایش داده می‌شوند.", "Search took too long. Current results are still shown."],
    ["ارتباط با سرور جستجو برقرار نشد. اینترنت را بررسی کنید؛ نتایج فعلی همچنان نمایش داده می‌شوند.", "Could not reach the search server. Check your connection; current results remain visible."],
    ["جستجوی زنده هنوز فعال نشده است؛ فعلاً لیست پایه نمایش داده می‌شود.", "Live search is not enabled yet; showing the starter list for now."],
    ["جستجوی زنده با کلید فعلی کار نمی‌کند؛ فعلاً لیست پایه نمایش داده می‌شود.", "Live search is not working with the current key; showing the starter list for now."],
    ["جستجوی زنده الان در دسترس نیست. آخرین نتیجه ذخیره‌شده نمایش داده شد.", "Live search is unavailable right now. Showing the last saved result."],
    ["جستجوی وب در این لحظه نتیجه‌ای نداد. لیست پایه نمایش داده شد. کمی بعد دوباره امتحان کن.", "Web search returned no results just now. Showing the starter list. Try again later."]
  ];
  function updateNoticeLanguage() {
    if (!el.alertBox || el.alertBox.hidden) return;
    var match = noticeTranslations.find(function (p) { return p.indexOf(el.alertBox.textContent) !== -1; });
    if (match) el.alertBox.textContent = match[isFa() ? 0 : 1];
  }

  function showAlert(message, tone) {
    el.alertBox.textContent = message;
    el.alertBox.className = "notice " + (tone === "info" ? "info" : "error");
    el.alertBox.hidden = false;
  }

  function hideAlert() {
    el.alertBox.hidden = true;
    el.alertBox.textContent = "";
  }

  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove("show");
    }, 2400);
  }

  /* ---------- Loading state ---------- */

  var statusTimer = null;
  var toastTimer = null;

  function setLoading(on) {
    state.loading = on;

    if (state.liveRaf) {
      cancelAnimationFrame(state.liveRaf);
      state.liveRaf = null;
    }

    el.searchBtn.classList.toggle("is-loading", on);
    el.searchBtn.disabled = on;
    el.searchBtn.setAttribute("aria-busy", on ? "true" : "false");
    el.btnLabel.textContent = on ? tFn("searching") : tFn("searchBtn");
    if (el.stopBtn) el.stopBtn.hidden = !on;

    if (on) {
      hideAlert();
      el.grid.innerHTML = Array.from({ length: 6 }, skeletonHtml).join(""); // 6 skeletons

      // Smooth live counter: climbs quickly at first, then slows down.
      state.liveValue = 0;
      el.resultCount.textContent = tFn("searchingWeb") + " — 0 " + tFn("foundSoFar");
      var start = performance.now();
      var maxLive = 48;
      function tick(now) {
        var t = (now - start) / 1000;
        var v = Math.round(maxLive * (1 - Math.exp(-t / 2.2)));
        if (v > maxLive) v = maxLive;
        if (v !== state.liveValue) {
          state.liveValue = v;
          el.resultCount.textContent =
            tFn("searchingWeb") + " — " + (isFa() ? faNum(v) : v) + " " + tFn("foundSoFar");
        }
        state.liveRaf = requestAnimationFrame(tick);
      }
      state.liveRaf = requestAnimationFrame(tick);

      clearInterval(statusTimer);
      el.status.textContent = tFn("searchingWeb");
    } else {
      clearInterval(statusTimer);
      statusTimer = null;
      el.status.textContent = "";
    }
  }

  /* ---------- Apply language to static UI ---------- */

  function applyLang() {
    var html = document.documentElement;
    html.lang = isFa() ? "fa" : "en";
    html.dir = isFa() ? "rtl" : "ltr";

    if (el.kickerText) el.kickerText.textContent = tFn("kicker");
    if (el.tagline) el.tagline.textContent = tFn("tagline");
    if (el.lead) el.lead.textContent = tFn("lead");
    if (el.termTitle) el.termTitle.textContent = tFn("termTitle");
    if (el.termCmd) el.termCmd.textContent = tFn("termCmd");
    if (el.ctaHint) el.ctaHint.textContent = tFn("ctaHint");
    if (el.btnLabel) el.btnLabel.textContent = state.loading ? tFn("searching") : tFn("searchBtn");
    if (el.stopLabel) el.stopLabel.textContent = tFn("stopBtn");
    if (el.statLabelTotal) el.statLabelTotal.textContent = tFn("statTotal");
    if (el.statLabelNoCard) el.statLabelNoCard.textContent = tFn("statNoCard");
    if (el.statLabelUpdated) el.statLabelUpdated.textContent = tFn("statUpdated");
    if (el.filterInput) el.filterInput.placeholder = tFn("filterPlaceholder");
    if (el.copyLabel) el.copyLabel.textContent = tFn("copyBtn");
    if (el.copyBtn) el.copyBtn.title = tFn("copyTitle");
    if (el.controlsNote) el.controlsNote.textContent = tFn("controlsNote");
    updateNoticeLanguage();
    if (el.warningStrong) el.warningStrong.textContent = tFn("warningStrong");
    if (el.warningSub) el.warningSub.textContent = tFn("warningSub");
    if (el.footerLine1) el.footerLine1.textContent = tFn("footer1");
    if (el.footerLine2) el.footerLine2.textContent = tFn("footer2");
    if (el.tutorialTitle) el.tutorialTitle.textContent = tFn("tutorialTitle");
    if (el.tutorialDesc) el.tutorialDesc.textContent = tFn("tutorialDesc");
    if (el.tutorialDownload) el.tutorialDownload.textContent = tFn("tutorialDownload");

    // chips
    var chips = el.chips ? el.chips.querySelectorAll(".chip") : [];
    for (var i = 0; i < chips.length; i++) {
      var f = chips[i].getAttribute("data-filter");
      var entry = I18N.chips[f];
      if (entry) chips[i].textContent = isFa() ? entry.fa : entry.en;
    }

    if (el.langToggle) el.langToggle.textContent = isFa() ? "EN" : "FA";
    if (el.tgGateTitle) el.tgGateTitle.textContent = tFn("gateTitle");
    if (el.tgGateSub) el.tgGateSub.textContent = tFn("gateSub");
    if (el.tgGateJoinLabel) el.tgGateJoinLabel.textContent = tFn("gateJoin");
    if (el.tgGateConfirmLabel) el.tgGateConfirmLabel.textContent = tFn("gateConfirm");
    if (el.tgGateLang) el.tgGateLang.textContent = isFa() ? "EN" : "FA";

    // title tag
    document.title = isFa() ? "TERMINAL | شکارچی سرور رایگان" : "TERMINAL | Free VPS Finder";
  }

  /* ---------- Translate remaining English summaries (Persian mode) ---------- */

  async function translateRemaining(list) {
    if (!isFa()) return;
    var targets = [];
    list.forEach(function (p) {
      if (p.summary && HAS_LATIN.test(p.summary) && !HAS_PERSIAN.test(p.summary)) {
        targets.push(p);
      }
    });
    await runWithConcurrency(targets, 4, async function (p) {
      p.summary = await translateToPersian(p.summary);
    });
  }

  /* ---------- The main action: search the web ---------- */

  async function searchNow() {
    if (state.loading) return;
    setLoading(true);

    var userCancelled = false;
    var beforeIds = state.providers.map(function (p) { return p.domain || p.url; }).sort().join("|");
    try {
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      state.abortController = controller;
      if (el.stopBtn) {
        el.stopBtn.onclick = function () {
          userCancelled = true;
          if (controller) controller.abort();
        };
      }
      var fetchTimer = setTimeout(function () {
        if (controller) controller.abort();
      }, 15000);
      var options = {
        headers: { Accept: "application/json" },
        cache: "no-store",
      };
      if (controller) options.signal = controller.signal;

      var res;
      var data = null;
      try {
        res = await fetch("/api/search", options);
        try {
          data = await res.json();
        } catch (e) {
          data = null;
        }
      } finally {
        clearTimeout(fetchTimer);
      }

      if (!res.ok || !data || !Array.isArray(data.providers)) {
        var apiError = new Error((data && (data.message || data.error)) || "HTTP " + res.status);
        apiError.friendly = data && typeof data.message === "string" ? data.message : "";
        throw apiError;
      }

      var providers = uniqueProviders(data.providers.map(normalizeProvider));
      var meta = data.meta || {};

      // Never delay results or the search timeout for optional translation.
      state.providers = providers;
      translateRemaining(providers).then(function () {
        if (state.providers === providers && !state.loading) render();
      });
      if (data.updatedAt) state.updatedAt = data.updatedAt;

      if (meta.keyMissing) {
        showAlert(
          isFa()
            ? "جستجوی زنده هنوز فعال نشده است؛ فعلاً لیست پایه نمایش داده می‌شود."
            : "Live search is not enabled yet; showing the starter list for now.",
          "info"
        );
      } else if (meta.keyInvalid) {
        showAlert(
          isFa()
            ? "جستجوی زنده با کلید فعلی کار نمی‌کند؛ فعلاً لیست پایه نمایش داده می‌شود."
            : "Live search is not working with the current key; showing the starter list for now.",
          "error"
        );
      } else if (meta.stale) {
        showAlert(
          isFa()
            ? "جستجوی زنده الان در دسترس نیست. آخرین نتیجه ذخیره‌شده نمایش داده شد."
            : "Live search is unavailable right now. Showing the last saved result.",
          "info"
        );
      } else if (meta.live === 0 && !meta.cached && meta.fallback) {
        showAlert(
          isFa()
            ? "جستجوی وب در این لحظه نتیجه‌ای نداد. لیست پایه نمایش داده شد. کمی بعد دوباره امتحان کن."
            : "Web search returned no results just now. Showing the starter list. Try again later.",
          "error"
        );
      }
    } catch (err) {
      console.error("Search failed:", err);
      if (userCancelled) {
        // User stopped the search: keep what we have, no scary message.
      } else {
        if (!state.providers.length) {
          state.providers = uniqueProviders(STARTERS.map(normalizeProvider));
          await translateRemaining(state.providers);
        }
        if (err && err.friendly) {
          showAlert(err.friendly, "error");
        } else if (err && err.name === "AbortError") {
          showAlert(
            isFa()
              ? "جستجو بیش از حد طول کشید. نتایج فعلی همچنان نمایش داده می‌شوند."
              : "Search took too long. Current results are still shown.",
            "error"
          );
        } else {
          showAlert(
            isFa()
              ? "ارتباط با سرور جستجو برقرار نشد. اینترنت را بررسی کنید؛ نتایج فعلی همچنان نمایش داده می‌شوند."
              : "Could not reach the search server. Check your connection; current results remain visible.",
            "error"
          );
        }
      }
    } finally {
      state.abortController = null;
      if (el.stopBtn) el.stopBtn.onclick = null;
      state.shown = state.pageSize;
      setLoading(false);
      render();
      // Restart at most one short animation; zero results never move.
      if (el.bounceBtn) {
        el.bounceBtn.classList.remove("bouncing");
        var afterIds = state.providers.map(function (p) { return p.domain || p.url; }).sort().join("|");
        if (state.providers.length && beforeIds !== afterIds) {
          el.bounceBtn.style.setProperty("--bounce", Math.min(64, state.providers.length * 2) + "px");
          void el.bounceBtn.offsetWidth;
          el.bounceBtn.classList.add("bouncing");
        }
      }
    }
  }

  /* ---------- Copy the list ---------- */

  async function copyList() {
    var list = filteredProviders();
    if (!list.length) {
      toast(tFn("noList"));
      return;
    }

    var lines = list.map(function (p, i) {
      return i + 1 + ". " + p.name + " — " + displaySummary(p) + " — " + p.url;
    });
    var text = "TERMINAL\n" + lines.join("\n");

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(tFn("copied") + " (" + (isFa() ? faNum(list.length) : list.length) + ")");
    } catch (e) {
      toast(tFn("copyFail"));
    }
  }

  /* ---------- Language toggle ---------- */

  async function setLang(lang) {
    if (lang !== "fa" && lang !== "en") return;
    state.lang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
    applyLang();

    // If switching to Persian, translate any English summaries we have.
    if (lang === "fa" && state.providers.length) {
      await translateRemaining(state.providers);
    }
    render();
  }

  /* ---------- Telegram membership gate ---------- */

  var TG_KEY = "fvph_tg_joined";

  function isTgJoined() {
    try { return localStorage.getItem(TG_KEY) === "1"; } catch (e) { return false; }
  }

  function setPageInert(inert) {
    // Keep the page behind the gate out of keyboard and screen-reader reach.
    var shell = document.querySelector(".shell");
    if (!shell) return;
    if (inert) {
      shell.setAttribute("aria-hidden", "true");
      try { shell.inert = true; } catch (e) { /* older browsers */ }
    } else {
      shell.removeAttribute("aria-hidden");
      try { shell.inert = false; } catch (e) { /* older browsers */ }
    }
  }

  function showTgGate() {
    if (!el.tgGate) return;
    el.tgGate.hidden = false;
    document.body.classList.add("tg-gate-open");
    setPageInert(true);
    // Move focus into the dialog so keyboard users start inside it.
    var first = el.tgGate.querySelector(".tg-gate-lang") || el.tgGate.querySelector("a, button");
    if (first && typeof first.focus === "function") {
      try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
    }
  }

  function hideTgGate() {
    if (!el.tgGate) return;
    el.tgGate.hidden = true;
    document.body.classList.remove("tg-gate-open");
    setPageInert(false);
  }

  function tgConfirm() {
    try { localStorage.setItem(TG_KEY, "1"); } catch (e) { /* ignore */ }
    hideTgGate();
    if (el.searchBtn && typeof el.searchBtn.focus === "function") {
      try { el.searchBtn.focus({ preventScroll: true }); } catch (e) { el.searchBtn.focus(); }
    }
  }

  /* ---------- Events ---------- */

  el.searchBtn.addEventListener("click", searchNow);
  el.copyBtn.addEventListener("click", copyList);

  if (el.langToggle) {
    el.langToggle.addEventListener("click", function () {
      setLang(isFa() ? "en" : "fa");
    });
  }

  if (el.tgGateConfirm) {
    el.tgGateConfirm.addEventListener("click", tgConfirm);
  }

  if (el.tgGateLang) {
    el.tgGateLang.addEventListener("click", function () {
      setLang(isFa() ? "en" : "fa");
    });
  }

  el.chips.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    state.filter = chip.getAttribute("data-filter") || "all";
    state.shown = state.pageSize;
    render();
  });

  // Wait until typing stops for 160ms, so cheap phones do not redraw on every key.
  var filterTimer = null;
  el.filterInput.addEventListener("input", function (e) {
    var value = asciiDigits(e.target.value.trim().toLowerCase());
    clearTimeout(filterTimer);
    filterTimer = setTimeout(function () {
      state.query = value;
      state.shown = state.pageSize;
      render();
    }, 160);
  });

  // "Clear filters" button inside the empty state
  el.grid.addEventListener("click", function (e) {
    var details = e.target.closest('[data-action="details"]');
    if (details) {
      var key = details.getAttribute('data-key');
      var opened = state.expanded.has(key);
      if (opened) state.expanded.delete(key); else state.expanded.add(key);
      details.setAttribute('aria-expanded', String(!opened));
      var panel = document.getElementById(details.getAttribute('aria-controls'));
      if (panel) panel.hidden = opened;
      details.querySelector('span').textContent = opened ? '+' : '−';
      return;
    }

    if (e.target.closest('[data-action="loadmore"]')) {
      state.shown += state.pageSize;
      render();
      return;
    }
    if (!e.target.closest('[data-action="reset"]')) return;
    clearTimeout(filterTimer);
    state.filter = "all";
    state.query = "";
    el.filterInput.value = "";
    state.shown = state.pageSize;
    render();
  });

  /* ---------- Start: show the starter list so the page is never empty ---------- */

  state.providers = uniqueProviders(STARTERS.map(normalizeProvider));
  // Translate starters' remaining English summaries if starting in Persian.
  applyLang();
  render();
  if (!isTgJoined()) showTgGate();
  (async function () {
    await translateRemaining(state.providers);
    render();
  })();
})();
