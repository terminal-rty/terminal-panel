(function () {
  "use strict";

  /* ---------- Small helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const t = (s) => (window.t ? window.t(s) : s);
  const isEn = () => Boolean(window.currentLang && window.currentLang() === "en");
  const L = (fa, en) => (isEn() ? en : fa);
  const num = (n) => new Intl.NumberFormat(isEn() ? "en-US" : "fa-IR").format(Number(n) || 0);
  const GB = 1024 * 1024 * 1024;
  const fmtGb = (bytes) => {
    const value = (Number(bytes) || 0) / GB;
    try {
      return new Intl.NumberFormat(isEn() ? "en-US" : "fa-IR", { maximumFractionDigits: 1 }).format(value);
    } catch (e) {
      return String(Math.round(value * 10) / 10);
    }
  };
  const fmtBytes = (bytes) => {
    const n = Number(bytes) || 0;
    if (n < 1024) return num(Math.round(n)) + " B";
    if (n < 1024 * 1024) return fmtNum(n / 1024, 1) + " KB";
    return fmtNum(n / (1024 * 1024), 2) + " MB";
  };
  function fmtNum(value, digits) {
    try {
      return new Intl.NumberFormat(isEn() ? "en-US" : "fa-IR", { maximumFractionDigits: digits === undefined ? 1 : digits }).format(value);
    } catch (e) {
      return String(value);
    }
  }
  const dateInputValue = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  const faTime = (iso) => {
    try {
      const locale = isEn() ? "en-US" : "fa-IR";
      return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
    } catch (e) {
      return iso || "";
    }
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICONS = {
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l4 4 10-10"/>',
    alert: '<path d="M12 4l9 16H3L12 4zM12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    inbox: '<path d="M4 13l2.5-7h11L20 13v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5zM4 13h5l1 2h4l1-2h5"/>',
    refresh: '<path d="M20 11a8 8 0 10-2.3 5.7M20 5v6h-6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'
  };
  function icon(name, cls) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "ic" + (cls ? " " + cls : ""));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = ICONS[name] || ICONS.info;
    return svg;
  }

  const ACTION_LABELS = {
    "auth.setup": "ایجاد حساب مدیر",
    "auth.login": "ورود موفق",
    "auth.login_failed": "تلاش ناموفق ورود",
    "auth.logout": "خروج",
    "auth.password_change": "تغییر رمز عبور",
    "auth.username_change": "تغییر نام کاربری",
    "server.create": "ثبت سرور",
    "server.test": "تست اتصال موفق",
    "server.test_failed": "تست اتصال ناموفق",
    "server.test_blocked": "اتصال مسدود شد",
    "server.host_key_trusted": "ثبت کلید میزبان",
    "xray.auto_setup": "راه‌اندازی AUTO",
    "xray.auto_setup_failed": "خطا در راه‌اندازی AUTO",
    "xray.config_apply": "اعمال کانفیگ Xray",
    "xray.config_apply_failed": "خطا در اعمال کانفیگ",
    "inbound.create": "ساخت اتصال",
    "inbound.update": "ویرایش اتصال",
    "inbound.delete": "حذف اتصال",
    "user.create": "ساخت کاربر",
    "user.update": "ویرایش کاربر",
    "user.delete": "حذف کاربر",
    "user.reset_traffic": "ریست ترافیک",
    "user.auto_disable": "غیرفعال‌سازی خودکار کاربر",
    "mode.set": "تغییر حالت کاری",
    "backup.create": "ساخت بکاپ",
    "backup.validate": "بررسی سلامت بکاپ",
  };

  const MODE_LABELS = { auto: "AUTO", pro: "PRO" };
  const STATUS = {
    pending: { label: "در انتظار اتصال", cls: "warn" },
    online: { label: "متصل", cls: "ok" },
    offline: { label: "خطا در اتصال", cls: "danger" },
    auth_failed: { label: "احراز هویت رد شد", cls: "danger" },
  };
  const STORAGE_STATUS = {
    verified: { label: "تأییدشده", cls: "ok" },
    unverified: { label: "تأییدنشده", cls: "warn" },
    problem: { label: "مشکل", cls: "danger" },
  };
  const KEY_SOURCE = { env: "متغیر محیطی", file: "فایل محلی", generated: "تولیدشده" };
  const DEFAULT_SNI = "www.microsoft.com";
  const PAGES = ["dashboard", "inbounds", "users", "servers", "settings", "logs"];

  const state = {
    mode: "auto",
    servers: [],
    inbounds: [],
    logs: [],
    stats: {},
    users: [],
    usersAll: [],
    audit: [],
    auditPage: 1,
    auditPageSize: 25,
    auditFilter: { category: "", from: "", to: "" },
    auditInfo: { total: 0, page: 1, pageSize: 25, totalPages: 1, hasMore: false },
    backups: [],
    backupsLoaded: false,
    userSearch: "",
    lastUserInbound: "",
    storage: null,
    meta: null,
    system: null,
    loaded: false,
    errors: {},
    loading: { dashboard: true, users: false, audit: false, system: true },
  };

  let currentPage = "dashboard";
  let editingInboundId = null;
  let editingUserId = null;
  let qrUser = null;
  let usersReq = 0;
  let auditReq = 0;
  let trafficSamples = [];
  let lastNet = null;
  let sysTimer = null;
  let systemReq = 0;
  const modalStack = [];

  /* ---------- API ---------- */
  function apiError(message, status) {
    const err = new Error(message);
    err.raw = message;
    err.status = status || 0;
    return err;
  }
  const errText = (e) => (e ? t((e && (e.raw || e.message)) || "درخواست انجام نشد.") : "");

  async function api(path, options) {
    const opts = options || {};
    const headers = { "X-Requested-With": "terminal" };
    if (opts.body) headers["Content-Type"] = "application/json";
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, opts.timeoutMs || 15000);
    let res;
    try {
      res = await fetch(path, {
        method: opts.method || "GET",
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        credentials: "same-origin",
        signal: controller.signal,
      });
    } catch (err) {
      if (err && err.name === "AbortError") throw apiError("زمان درخواست تمام شد.", 0);
      throw apiError("خطای شبکه. اتصال را بررسی کن.", 0);
    } finally {
      clearTimeout(timer);
    }
    let data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    if (res.status === 401) {
      window.location.href = "/login.html";
      throw apiError("نشست منقضی شده است. دوباره وارد شو.", 401);
    }
    if (res.status === 403) throw apiError(data.message || "دسترسی مجاز نیست.", 403);
    if (res.status === 429) throw apiError(data.message || "تلاش‌های زیاد. کمی بعد دوباره امتحان کن.", 429);
    if (res.status >= 500) throw apiError(data.message || "خطای سرور. کمی بعد دوباره امتحان کن.", res.status);
    if (!res.ok) throw apiError(data.message || "درخواست انجام نشد.", res.status);
    return data;
  }

  /* ---------- DOM helpers ---------- */
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }
  function badge(text, cls) {
    const b = make("span", "badge " + (cls || "neutral"), t(text));
    return b;
  }
  function cell(text, cls, label) {
    const td = make("td", cls || "", text);
    if (label) td.dataset.label = t(label);
    return td;
  }
  function factRow(label, valueNode) {
    const row = make("div", "fact");
    row.appendChild(make("dt", "", t(label)));
    const dd = document.createElement("dd");
    if (valueNode instanceof Node) dd.appendChild(valueNode);
    else dd.textContent = valueNode === undefined || valueNode === null ? "—" : String(valueNode);
    row.appendChild(dd);
    return row;
  }
  function factValue(text, mono) {
    const wrap = make("span", "fact-value-wrap");
    wrap.appendChild(make("span", mono ? "mono" : "", text));
    return wrap;
  }
  function skeletonLines(container, count) {
    if (!container) return;
    container.textContent = "";
    for (let i = 0; i < count; i++) {
      const line = make("div", "skeleton skeleton-line" + (i === count - 1 && count > 1 ? " short" : ""));
      container.appendChild(line);
    }
  }
  function listSkeleton(container, count) {
    if (!container) return;
    container.textContent = "";
    for (let i = 0; i < count; i++) container.appendChild(make("div", "skeleton skeleton-card"));
  }
  function tableSkeleton(body, rows) {
    if (!body) return;
    body.textContent = "";
    for (let i = 0; i < rows; i++) {
      const tr = make("tr", "skeleton-row");
      const td = make("td");
      td.colSpan = 5;
      td.appendChild(make("div", "skeleton skeleton-line"));
      tr.appendChild(td);
      body.appendChild(tr);
    }
  }
  function emptyBlock(text, iconName) {
    const wrap = make("div", "empty-state");
    wrap.appendChild(icon(iconName || "inbox"));
    wrap.appendChild(make("p", "", t(text)));
    return wrap;
  }
  function stateBlock(text, opts) {
    const o = opts || {};
    const wrap = make("div", "state" + (o.kind === "error" ? " state-error" : ""));
    wrap.appendChild(icon(o.kind === "error" ? "alert" : "inbox"));
    if (o.title) wrap.appendChild(make("p", "state-title", t(o.title)));
    wrap.appendChild(make("p", "state-text", t(text)));
    if (o.onRetry) {
      const btn = make("button", "btn btn-ghost btn-sm", t(o.retryLabel || "تلاش دوباره"));
      btn.type = "button";
      btn.addEventListener("click", o.onRetry);
      wrap.appendChild(btn);
    }
    return wrap;
  }
  function setState(container, node) {
    if (!container) return;
    container.textContent = "";
    if (!node) { container.hidden = true; return; }
    container.hidden = false;
    container.appendChild(node);
  }
  function alertBlock(kind, title, text, action) {
    const box = make("div", "notice notice-" + kind);
    box.setAttribute("role", kind === "danger" ? "alert" : "note");
    box.appendChild(icon(kind === "danger" ? "alert" : kind === "warn" ? "alert" : "info"));
    const body = make("div", "notice-body");
    if (title) body.appendChild(make("p", "notice-title", t(title)));
    if (text) body.appendChild(make("p", "", t(text)));
    if (action && action.label) {
      const btn = make("button", "btn btn-ghost btn-sm", t(action.label));
      btn.type = "button";
      btn.addEventListener("click", action.onClick);
      body.appendChild(btn);
    }
    box.appendChild(body);
    return box;
  }

  /* ---------- Toasts ---------- */
  function dismissToast(el) {
    if (!el || !el.parentNode) return;
    el.classList.remove("show");
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
  }
  function toast(text, kind, opts) {
    const region = $("toastRegion");
    if (!region) return;
    const type = kind === "ok" ? "success" : kind === "error" ? "error" : kind === "warn" || kind === "warning" ? "warning" : "info";
    while (region.children.length >= 3) region.removeChild(region.firstElementChild);
    const el = make("div", "toast toast-" + type);
    el.setAttribute("role", type === "error" ? "alert" : "status");
    el.appendChild(icon(type === "success" ? "check" : type === "warning" || type === "error" ? "alert" : "info"));
    el.appendChild(make("span", "toast-text", t(text)));
    const close = make("button", "toast-close");
    close.type = "button";
    close.setAttribute("aria-label", t("بستن اعلان"));
    close.appendChild(icon("x"));
    close.addEventListener("click", function () { dismissToast(el); });
    el.appendChild(close);
    region.appendChild(el);
    requestAnimationFrame(function () { el.classList.add("show"); });
    const persistent = opts && opts.persistent;
    if (!persistent) setTimeout(function () { dismissToast(el); }, type === "error" ? 6000 : 4200);
  }

  /* ---------- Modals (focus management + trap) ---------- */
  function focusables(root) {
    if (!root) return [];
    const nodes = root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (el) {
      return !el.hidden && (el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement);
    });
  }
  function openModal(id, trigger, focusTarget) {
    const el = $(id);
    if (!el) return;
    const prev = trigger || document.activeElement;
    el.hidden = false;
    document.body.classList.add("modal-open");
    const idx = modalStack.findIndex(function (m) { return m.id === id; });
    if (idx >= 0) modalStack.splice(idx, 1);
    modalStack.push({ id: id, prev: prev });
    const target = focusTarget || el.querySelector("[autofocus]") || focusables(el)[0];
    requestAnimationFrame(function () { if (target && target.focus) target.focus(); });
  }
  function hideModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
    const idx = modalStack.findIndex(function (m) { return m.id === id; });
    if (idx >= 0) {
      const entry = modalStack.splice(idx, 1)[0];
      if (entry.prev && entry.prev.focus) { try { entry.prev.focus(); } catch (e) { /* ignore */ } }
    }
    if (!modalStack.length) document.body.classList.remove("modal-open");
  }
  function topModal() {
    if (!modalStack.length) return null;
    return $(modalStack[modalStack.length - 1].id);
  }

  let confirmResolver = null;
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      confirmResolver = resolve;
      const title = $("confirmTitle");
      const desc = $("confirmDesc");
      const note = $("confirmNote");
      const ok = $("confirmOk");
      const cancel = $("confirmCancel");
      if (title) title.textContent = t(opts.title || "تأیید");
      if (desc) desc.textContent = opts.message || "";
      if (note) {
        if (opts.note) { note.textContent = t(opts.note); note.hidden = false; }
        else { note.textContent = ""; note.hidden = true; }
      }
      if (ok) {
        ok.textContent = t(opts.confirmLabel || "تأیید");
        ok.className = "btn " + (opts.danger === false ? "btn-primary" : "btn-danger");
      }
      openModal("confirmModal", document.activeElement, opts.danger === false ? ok : cancel);
    });
  }
  function settleConfirm(value) {
    hideModal("confirmModal");
    const r = confirmResolver;
    confirmResolver = null;
    if (r) r(value);
  }

  /* ---------- Account menu ---------- */
  function setAccountMenu(open, restoreFocus) {
    const menu = $("accountMenu");
    const btn = $("accountBtn");
    if (!menu || !btn) return;
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      const first = menu.querySelector("button");
      if (first) first.focus();
    } else if (restoreFocus) {
      btn.focus();
    }
  }
  function closeAccountMenu(restoreFocus) {
    const menu = $("accountMenu");
    if (menu && !menu.hidden) setAccountMenu(false, restoreFocus);
  }

  /* ---------- Drawer (mobile) ---------- */
  const mobileQuery = window.matchMedia("(max-width: 1023px)");
  const isMobile = () => mobileQuery.matches;
  function syncSidebarInert() {
    const sidebar = $("sidebar");
    const main = $("mainContent");
    if (!sidebar) return;
    if (isMobile()) {
      const open = sidebar.classList.contains("open");
      sidebar.inert = !open;
      if (main) main.inert = open;
    } else {
      sidebar.inert = false;
      if (main) main.inert = false;
      sidebar.classList.remove("open");
      const backdrop = $("drawerBackdrop");
      if (backdrop) backdrop.hidden = true;
      document.body.classList.remove("drawer-open");
      const menuBtn = $("menuBtn");
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    }
  }
  function openDrawer() {
    const sidebar = $("sidebar");
    const backdrop = $("drawerBackdrop");
    const menuBtn = $("menuBtn");
    if (!sidebar) return;
    sidebar.classList.add("open");
    if (backdrop) backdrop.hidden = false;
    document.body.classList.add("drawer-open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
    syncSidebarInert();
    const close = $("menuCloseBtn");
    if (close) setTimeout(function () { close.focus(); }, 40);
  }
  function closeDrawer(restoreFocus) {
    const sidebar = $("sidebar");
    const backdrop = $("drawerBackdrop");
    const menuBtn = $("menuBtn");
    if (!sidebar) return;
    const wasOpen = sidebar.classList.contains("open");
    sidebar.classList.remove("open");
    if (backdrop) backdrop.hidden = true;
    document.body.classList.remove("drawer-open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    syncSidebarInert();
    if (wasOpen && restoreFocus !== false && isMobile() && menuBtn) menuBtn.focus();
  }

  /* ---------- Sidebar collapse (desktop) ---------- */
  function setCollapsed(collapsed, persist) {
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    const btn = $("sidebarToggle");
    if (btn) {
      btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      btn.setAttribute("aria-label", t(collapsed ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"));
    }
    if (persist) { try { localStorage.setItem("terminal.sidebar", collapsed ? "collapsed" : "expanded"); } catch (e) { /* ignore */ } }
  }
  function initSidebarCollapse() {
    let collapsed = false;
    try { collapsed = localStorage.getItem("terminal.sidebar") === "collapsed"; } catch (e) { /* ignore */ }
    setCollapsed(collapsed, false);
  }

  /* ---------- Navigation ---------- */
  function pageFromHash() {
    const raw = String(location.hash || "").replace(/^#\/?/, "");
    return PAGES.indexOf(raw) >= 0 ? raw : "dashboard";
  }
  function showPage(page, opts) {
    const o = opts || {};
    if (PAGES.indexOf(page) < 0) page = "dashboard";
    currentPage = page;
    document.querySelectorAll(".page").forEach(function (p) { p.hidden = p.id !== "page-" + page; });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      const active = btn.dataset.page === page;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    closeAccountMenu(false);
    if (isMobile()) closeDrawer(false);
    if (o.updateHash !== false) {
      const hash = "#/" + page;
      if (location.hash !== hash) {
        try { history.pushState({ page: page }, "", hash); } catch (e) { location.hash = hash; }
      }
    }
    if (page === "dashboard") { loadSystem(); drawTrafficChart(); }
    if (page === "users") loadUsers();
    if (page === "logs") loadAudit();
    if (page === "settings") { renderSettingsMeta(); loadBackups(); }
    if (o.focus !== false) {
      const main = $("mainContent");
      if (main) main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
  function navigate(page) {
    if (page === currentPage) {
      if (isMobile()) closeDrawer(false);
      return;
    }
    showPage(page, { focus: true, updateHash: true });
  }

  /* ---------- Data loaders ---------- */
  async function loadDashboardData() {
    try {
      // One-click cloud deploys may wait while the local node and Xray install.
      const data = await api("/api/dashboard", { timeoutMs: 240000 });
      state.stats = data.stats || {};
      state.mode = data.mode || "auto";
      state.servers = data.servers || [];
      state.inbounds = data.inbounds || [];
      state.logs = data.logs || [];
      delete state.errors.dashboard;
    } catch (e) {
      state.errors.dashboard = e.raw || e.message;
    }
    state.loading.dashboard = false;
    state.loaded = true;
    renderMode();
    renderStats();
    // /api/users may resolve before /api/dashboard; state.loaded is true now.
    renderUserStats();
    renderProServers();
    renderServers();
    renderInbounds();
    renderLogs();
    renderLogsState();
  }

  async function loadStorage() {
    try {
      const data = await api("/api/storage");
      state.storage = data.storage || null;
      delete state.errors.storage;
    } catch (e) {
      state.errors.storage = e.raw || e.message;
    }
    renderStorage();
    renderWarnings();
    renderSettingsMeta();
  }

  async function loadMeta() {
    try {
      const data = await api("/api/meta", { timeoutMs: 240000 });
      state.meta = data;
      delete state.errors.meta;
      // Pterodactyl/KataBump single-port hosts usually run unprivileged, so
      // suggest a high loopback port instead of privileged 443 for new PRO inbounds.
      const portInput = $("inboundPort");
      if (portInput && !editingInboundId && data.singlePort && (portInput.value === "" || portInput.value === "443")) {
        portInput.value = defaultInboundPort();
      }
    } catch (e) {
      state.errors.meta = e.raw || e.message;
    }
    renderBackup();
    renderWarnings();
    renderSettingsMeta();
  }

  async function loadAllUsers() {
    try {
      const data = await api("/api/users", { timeoutMs: 240000 });
      state.usersAll = data.users || [];
      delete state.errors.usersSummary;
    } catch (e) {
      state.errors.usersSummary = e.raw || e.message;
    }
    renderUserStats();
    renderStats();
  }

  async function loadSystem() {
    const seq = ++systemReq;
    state.loading.system = true;
    try {
      const data = await api("/api/system");
      if (seq !== systemReq) return;
      state.system = data;
      delete state.errors.system;
      renderSystem();
    } catch (e) {
      if (seq !== systemReq) return;
      state.errors.system = e.raw || e.message;
      renderSystem();
    } finally {
      if (seq === systemReq) state.loading.system = false;
    }
  }

  async function refreshAll(silent) {
    await Promise.allSettled([loadDashboardData(), loadStorage(), loadMeta(), loadAllUsers()]);
    if (currentPage === "logs") await loadAudit();
    else loadAudit();
    await loadSystem();
    if (!silent && state.errors.dashboard) toast(state.errors.dashboard, "error");
  }

  async function loadAudit() {
    const seq = ++auditReq;
    state.loading.audit = true;
    renderAuditState();
    try {
      const q = new URLSearchParams();
      q.set("limit", String(state.auditPageSize));
      q.set("page", String(state.auditPage));
      const f = state.auditFilter || {};
      if (f.category) q.set("category", f.category);
      if (f.from) {
        const d = new Date(f.from + "T00:00:00");
        if (!Number.isNaN(d.getTime())) q.set("from", d.toISOString());
      }
      if (f.to) {
        const d = new Date(f.to + "T23:59:59.999");
        if (!Number.isNaN(d.getTime())) q.set("to", d.toISOString());
      }
      const data = await api("/api/audit?" + q.toString());
      if (seq !== auditReq) return;
      state.audit = data.logs || [];
      state.auditInfo = {
        total: data.total || 0,
        page: data.page || 1,
        pageSize: data.pageSize || state.auditPageSize,
        totalPages: data.totalPages || 1,
        hasMore: !!data.hasMore,
      };
      state.auditPage = state.auditInfo.page;
      delete state.errors.audit;
    } catch (e) {
      if (seq !== auditReq) return;
      state.errors.audit = e.raw || e.message;
    } finally {
      if (seq === auditReq) state.loading.audit = false;
    }
    if (seq === auditReq) { renderAudit(); renderAuditState(); }
  }

  /* ---------- Dashboard renders ---------- */
  function renderStats() {
    const stats = state.stats || {};
    const set = function (id, value) { if ($(id)) $(id).textContent = value; };
    if (state.loading.dashboard) return;
    set("statServers", state.errors.dashboard ? "—" : num(stats.servers || 0));
    set("statInbounds", state.errors.dashboard ? "—" : num(stats.inbounds || 0));
    set("statUsers", state.errors.usersSummary ? "—" : num(state.usersAll.length));
    set("statLogs", state.errors.dashboard ? "—" : num(stats.logs || 0));
  }

  function renderMode() {
    document.querySelectorAll(".mode-btn").forEach(function (btn) {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderStats();
  }

  function renderWarnings() {
    const box = $("dashWarnings");
    if (!box) return;
    box.textContent = "";
    if (state.loaded && state.errors.dashboard) {
      box.appendChild(alertBlock("danger", "بارگذاری داده‌ها ممکن نشد.", state.errors.dashboard, {
        label: "تلاش دوباره",
        onClick: function () { refreshAll(); },
      }));
    }
    if (state.meta && state.meta.unsafeDefaultAdmin) {
      box.appendChild(alertBlock("danger", "حساب پیش‌فرض ناامن شناسایی شد", "حساب admin با رمز admin هنوز فعال است. همین حالا از تنظیمات رمز عبور را تغییر بده.", {
        label: "رفتن به تنظیمات",
        onClick: function () { navigate("settings"); },
      }));
    }
    const storage = state.storage;
    if (storage) {
      if (storage.status === "problem") {
        box.appendChild(alertBlock("danger", "وضعیت ذخیره‌سازی مشکل دارد", "پوشه داده قابل نوشتن نیست یا کلید رمزنگاری با پایگاه داده هم‌خوان نیست. داده‌ها ممکن است از بین بروند.", {
          label: "بررسی دوباره",
          onClick: function () { loadStorage(); loadMeta(); },
        }));
      } else if (storage.status === "unverified") {
        box.appendChild(alertBlock("warn", "ماندگاری داده تأییدنشده است", "کلید رمزنگاری در فایل محلی است. برای حفظ داده‌ها بعد از بازاستقرار، یک ولوم پایدار متصل کن و کلید را جدا نگه دار."));
      }
    }
  }

  function renderStorage() {
    const body = $("storageBody");
    const badgeEl = $("storageBadge");
    if (!body) return;
    body.textContent = "";
    if (state.errors.storage) {
      if (badgeEl) badgeEl.hidden = true;
      body.appendChild(stateBlock(state.errors.storage, { kind: "error", title: "اطلاعات ذخیره‌سازی در دسترس نیست.", onRetry: loadStorage }));
      return;
    }
    if (!state.storage) {
      if (badgeEl) badgeEl.hidden = true;
      skeletonLines(body, 4);
      return;
    }
    const storage = state.storage;
    const info = STORAGE_STATUS[storage.status] || { label: storage.status || "—", cls: "neutral" };
    if (badgeEl) {
      badgeEl.hidden = false;
      badgeEl.className = "badge " + info.cls;
      badgeEl.textContent = t(info.label);
    }
    const dl = make("dl", "facts");
    dl.appendChild(factRow("منبع کلید", KEY_SOURCE[storage.masterKeySource] ? t(KEY_SOURCE[storage.masterKeySource]) : "—"));
    dl.appendChild(factRow("پوشه داده", storage.dataDirWritable ? t("قابل نوشتن") : t("غیرقابل نوشتن")));
    dl.appendChild(factRow("پایگاه داده", storage.databaseExists ? t("موجود") : t("جدید")));
    body.appendChild(dl);
    let hint = "";
    if (storage.status === "verified") hint = "کلید از متغیر محیطی خوانده می‌شود و در بازاستقرار باقی می‌ماند.";
    else if (storage.status === "problem") hint = "ذخیره‌سازی مشکل دارد. قبل از ادامه، پوشه داده و کلید را بررسی کن.";
    else if (storage.masterKeySource === "file") hint = "کلید در فایل محلی ذخیره شده است. برای ماندگاری، یک ولوم پایدار متصل کن.";
    else hint = "کلید به‌صورت محلی ساخته شد. برای ماندگاری، یک ولوم پایدار متصل کن.";
    body.appendChild(make("p", "form-note", t(hint)));
  }

  function renderBackup() {
    const body = $("backupBody");
    if (!body) return;
    body.textContent = "";
    if (state.errors.meta) {
      body.appendChild(stateBlock(state.errors.meta, { kind: "error", title: "اطلاعات نسخه و بکاپ در دسترس نیست.", onRetry: loadMeta }));
      return;
    }
    if (!state.meta) { skeletonLines(body, 3); return; }
    const meta = state.meta;
    const backup = meta.backup || { count: 0, latest: null };
    const dl = make("dl", "facts");
    const versionWrap = make("span", "fact-value-wrap");
    versionWrap.appendChild(make("span", "mono", "v" + (meta.version || "—")));
    dl.appendChild(factRow("نسخه برنامه", versionWrap));
    if (backup.latest) {
      const wrap = make("span", "fact-value-wrap");
      wrap.appendChild(badge("موجود", "ok"));
      wrap.appendChild(make("span", "fact-file", backup.latest.createdAt ? faTime(backup.latest.createdAt) : "—"));
      wrap.appendChild(make("span", "fact-file", backup.latest.fileName || ""));
      dl.appendChild(factRow("آخرین بکاپ", wrap));
      dl.appendChild(factRow("حجم بکاپ", factValue(fmtBytes(backup.latest.sizeBytes), true)));
    } else {
      dl.appendChild(factRow("آخرین بکاپ", t("بکاپی ثبت نشده است.")));
    }
    dl.appendChild(factRow("تعداد بکاپ‌ها", num(backup.count || 0)));
    body.appendChild(dl);
    body.appendChild(make("p", "form-note", t("بکاپ‌ها با اسکریپت backup.mjs و دستور VACUUM INTO ساخته می‌شوند.")));
  }

  function userStatus(user) {
    const expired = Boolean(user.expired) || (user.expiresAt ? Date.parse(user.expiresAt) <= Date.now() : false);
    const overQuota = user.quotaBytes !== null && user.quotaBytes !== undefined && Number(user.usedBytes) >= Number(user.quotaBytes);
    const enabled = Boolean(user.enabled);
    const days = user.expiresAt ? Math.ceil((Date.parse(user.expiresAt) - Date.now()) / 86400000) : null;
    const percent = user.quotaBytes ? Math.min(100, (Number(user.usedBytes) / Number(user.quotaBytes)) * 100) : 0;
    let level = "ok";
    if (!enabled || expired || overQuota) level = "danger";
    else if ((days !== null && days <= 3) || (user.quotaBytes !== null && percent >= 85)) level = "warn";
    return { expired, overQuota, enabled, days, percent, level, active: enabled && !expired && !overQuota };
  }

  function renderUserStats() {
    const body = $("userStatsBody");
    if (!body) return;
    body.textContent = "";
    if (state.errors.usersSummary) {
      body.appendChild(stateBlock(state.errors.usersSummary, { kind: "error", title: "بارگذاری کاربران ممکن نشد.", onRetry: loadAllUsers }));
      return;
    }
    if (!state.loaded) { skeletonLines(body, 3); return; }
    const users = state.usersAll || [];
    if (!users.length) {
      body.appendChild(emptyBlock("کاربری وجود ندارد.", "inbox"));
      return;
    }
    let active = 0;
    let near = 0;
    users.forEach(function (u) {
      const st = userStatus(u);
      if (st.active) {
        active += 1;
        if ((st.days !== null && st.days <= 3) || (u.quotaBytes !== null && u.quotaBytes !== undefined && st.percent >= 85)) near += 1;
      }
    });
    const inactive = users.length - active;
    const total = users.length;
    const pct = function (n) { return total ? (n / total) * 100 : 0; };
    const bar = make("div", "bar-stack");
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", L("نمودار وضعیت کاربران", "User status chart"));
    [
      ["ok", active - near],
      ["warn", near],
      ["off", inactive],
    ].forEach(function (seg) {
      if (seg[1] <= 0) return;
      const el = make("span", "bar-seg " + seg[0]);
      el.style.width = pct(seg[1]) + "%";
      bar.appendChild(el);
    });
    body.appendChild(bar);
    const legend = make("div", "legend");
    [
      ["ok", "کاربران فعال", active],
      ["warn", "نزدیک به اتمام", near],
      ["off", "غیرفعال یا منقضی", inactive],
    ].forEach(function (item) {
      const li = make("span", "legend-item");
      li.appendChild(make("span", "legend-dot " + item[0]));
      li.appendChild(make("span", "", t(item[1]) + ": " + num(item[2])));
      legend.appendChild(li);
    });
    body.appendChild(legend);
    const dl = make("dl", "facts");
    dl.appendChild(factRow("مجموع کاربران", num(total)));
    dl.appendChild(factRow("کاربران فعال", num(active)));
    dl.appendChild(factRow("نزدیک به اتمام", num(near)));
    dl.appendChild(factRow("غیرفعال یا منقضی", num(inactive)));
    body.appendChild(dl);
  }

  function renderSystem() {
    const content = $("hostContent");
    const errorBox = $("hostError");
    if (!content || !errorBox) return;
    if (state.loading.system && !state.system && !state.errors.system) {
      content.hidden = false;
      errorBox.hidden = true;
      return;
    }
    if (state.errors.system) {
      content.hidden = true;
      setState(errorBox, stateBlock(state.errors.system, { kind: "error", title: "داده‌های میزبان در دسترس نیست.", onRetry: loadSystem }));
      errorBox.hidden = false;
      errorBox.className = "state-wrap";
      return;
    }
    const data = state.system;
    if (!data) return;
    content.hidden = false;
    errorBox.hidden = true;
    setGauge("gaugeCpuBar", "gaugeCpuVal", data.cpu && data.cpu.loadPercent);
    setGauge("gaugeRamBar", "gaugeRamVal", data.memory && data.memory.percent);
    setGauge("gaugeDiskBar", "gaugeDiskVal", data.disk && data.disk.percent);
    if ($("sysUptime")) {
      const u = Number(data.uptimeSec) || 0;
      const days = Math.floor(u / 86400);
      const h = Math.floor((u % 86400) / 3600);
      const m = Math.floor((u % 3600) / 60);
      $("sysUptime").textContent = (days > 0 ? days + "d " : "") + h + "h " + m + "m";
    }
    if ($("sysLoad")) {
      const l = data.cpu || {};
      $("sysLoad").textContent = (l.load1 || 0).toFixed(2) + " / " + (l.cores || 1);
    }
    if (data.network) {
      const now = Date.now();
      if (lastNet) {
        const dt = (now - lastNet.t) / 1000;
        if (dt > 0) {
          const rxRate = (data.network.rxBytes - lastNet.rx) / dt;
          const txRate = (data.network.txBytes - lastNet.tx) / dt;
          trafficSamples.push({ t: now, rx: Math.max(0, rxRate), tx: Math.max(0, txRate) });
          if (trafficSamples.length > 40) trafficSamples.shift();
          drawTrafficChart();
        }
      }
      lastNet = { t: now, rx: data.network.rxBytes, tx: data.network.txBytes };
    }
  }

  function setGauge(barId, valId, percent) {
    const bar = $(barId);
    const val = $(valId);
    const p = Math.max(0, Math.min(100, Number(percent) || 0));
    if (bar) {
      const circ = 2 * Math.PI * 46;
      bar.style.strokeDasharray = String(circ);
      bar.style.strokeDashoffset = String(circ * (1 - p / 100));
    }
    if (val) val.textContent = Math.round(p) + "%";
  }

  function drawTrafficChart() {
    const canvas = $("trafficChart");
    const note = $("trafficNote");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);
    const styles = getComputedStyle(document.documentElement);
    const rxColor = styles.getPropertyValue("--chart-rx").trim() || "#22c55e";
    const txColor = styles.getPropertyValue("--chart-tx").trim() || "#fbbf24";
    const gridColor = styles.getPropertyValue("--chart-grid").trim() || "rgba(148,163,155,.16)";
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    if (trafficSamples.length < 2) {
      if (note) note.hidden = false;
      return;
    }
    if (note) note.hidden = true;
    const maxVal = Math.max(1, ...trafficSamples.map(function (s) { return Math.max(s.rx, s.tx); }));
    const n = trafficSamples.length;
    function plot(key, color) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      trafficSamples.forEach(function (s, i) {
        const x = (i / (n - 1)) * w;
        const y = h - (s[key] / maxVal) * (h - 14) - 7;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    plot("rx", rxColor);
    plot("tx", txColor);
  }

  /* ---------- Inbounds ---------- */
  function defaultInboundPort() {
    const meta = state.meta || {};
    if (meta.singlePort && meta.suggestedInboundPort) return String(meta.suggestedInboundPort);
    return "443";
  }
  function resetProForm() {
    editingInboundId = null;
    const form = $("inboundForm");
    if (form) form.reset();
    if ($("inboundServer")) $("inboundServer").disabled = false;
    if ($("inboundTag")) $("inboundTag").value = "";
    if ($("inboundPort")) $("inboundPort").value = defaultInboundPort();
    if ($("inboundSni")) $("inboundSni").value = DEFAULT_SNI;
    if ($("inboundFormTitle")) $("inboundFormTitle").textContent = t("افزودن اینباند");
    setButtonLabel($("inboundSubmit"), "افزودن");
    if ($("inboundCancel")) $("inboundCancel").hidden = true;
    if ($("inboundMessage")) $("inboundMessage").hidden = true;
    renderProServers();
  }
  function setButtonLabel(btn, key) {
    if (!btn) return;
    const label = btn.querySelector(".btn-label") || btn;
    label.textContent = t(key);
  }

  function renderProServers() {
    const select = $("inboundServer");
    if (!select) return;
    const editing = (state.inbounds || []).find(function (inbound) { return inbound.id === editingInboundId; });
    const previous = (editing && editing.serverId) || select.value || "";
    select.textContent = "";
    const servers = state.servers || [];
    servers.forEach(function (server) {
      const option = document.createElement("option");
      option.value = server.id;
      option.textContent = server.name + " · " + server.host;
      select.appendChild(option);
    });
    if (!servers.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = t("هنوز سروری ثبت نشده است");
      select.appendChild(option);
    }
    if (servers.some(function (server) { return server.id === previous; })) select.value = previous;
    select.disabled = Boolean(editingInboundId) || servers.length === 0;
    if ($("inboundSubmit")) $("inboundSubmit").disabled = servers.length === 0;
    if ($("applyBtn")) $("applyBtn").disabled = state.mode !== "pro" || servers.length === 0;
    if ($("applyHint")) $("applyHint").hidden = state.mode === "pro" || !state.loaded;
  }

  function renderInbounds() {
    const list = $("inboundsList");
    if (!list) return;
    list.textContent = "";
    const stateWrap = $("inboundsState");
    if (state.loading.dashboard) {
      setState(stateWrap, null);
      listSkeleton(list, 2);
      if ($("inboundsEmpty")) $("inboundsEmpty").hidden = true;
      return;
    }
    if (state.errors.dashboard) {
      list.textContent = "";
      if ($("inboundsEmpty")) $("inboundsEmpty").hidden = true;
      setState(stateWrap, stateBlock("بارگذاری اینباندها ممکن نشد.", { kind: "error", title: "بارگذاری اینباندها ممکن نشد.", onRetry: function () { refreshAll(); } }));
      return;
    }
    setState(stateWrap, null);
    const inbounds = state.inbounds || [];
    const empty = $("inboundsEmpty");
    if (empty) empty.hidden = inbounds.length > 0;

    inbounds.forEach(function (inbound) {
      const card = make("article", "item-card inbound-card");

      const head = make("header", "item-head");
      const idBox = make("div", "item-id");
      idBox.appendChild(make("span", "dot " + (inbound.enabled ? "ok" : "warn")));
      const idText = make("div", "item-id-text");
      const title = make("span", "item-title", inbound.tag);
      title.setAttribute("dir", "ltr");
      idText.appendChild(title);
      const sub = make("span", "item-sub", String(inbound.protocol || "").toUpperCase() + " · " + inbound.listenPort);
      sub.setAttribute("dir", "ltr");
      idText.appendChild(sub);
      idBox.appendChild(idText);
      head.appendChild(idBox);
      head.appendChild(badge(MODE_LABELS[inbound.modeOrigin] || inbound.modeOrigin, "neutral"));
      card.appendChild(head);

      const meta = make("div", "item-meta");
      const serverChip = make("span", "chip");
      serverChip.appendChild(make("span", "", t("سرور")));
      const serverVal = make("span", "", (inbound.serverName || "—") + (inbound.serverHost ? " · " + inbound.serverHost : ""));
      serverVal.setAttribute("dir", "auto");
      serverChip.appendChild(serverVal);
      meta.appendChild(serverChip);
      const portChip = make("span", "chip");
      portChip.appendChild(make("span", "", t("پورت")));
      portChip.appendChild(make("span", "mono", num(inbound.listenPort)));
      meta.appendChild(portChip);
      card.appendChild(meta);

      if (inbound.link) {
        const linkRow = make("div", "link-row");
        const linkText = make("span", "link-text", inbound.link);
        linkText.dir = "ltr";
        linkText.title = inbound.link;
        const copyBtn = make("button", "btn btn-ghost btn-sm", t("کپی لینک"));
        copyBtn.type = "button";
        copyBtn.setAttribute("aria-label", L("کپی لینک اتصال ", "Copy connection link ") + inbound.tag);
        copyBtn.addEventListener("click", function () { copyLink(inbound.link); });
        linkRow.appendChild(linkText);
        linkRow.appendChild(copyBtn);
        card.appendChild(linkRow);
      }

      const foot = make("footer", "item-foot");
      const footMeta = make("div", "item-foot-meta");
      footMeta.appendChild(badge(inbound.enabled ? "فعال" : "غیرفعال", inbound.enabled ? "ok" : "warn"));
      foot.appendChild(footMeta);

      if (inbound.modeOrigin === "pro" && state.mode === "pro") {
        const group = make("div", "action-group");
        const toggleBtn = make("button", "btn btn-ghost btn-sm", t(inbound.enabled ? "غیرفعال کن" : "فعال کن"));
        toggleBtn.type = "button";
        toggleBtn.addEventListener("click", function () { toggleInbound(inbound, toggleBtn); });
        const editBtn = make("button", "btn btn-ghost btn-sm", t("ویرایش"));
        editBtn.type = "button";
        editBtn.addEventListener("click", function () { startEditInbound(inbound); });
        const deleteBtn = make("button", "btn btn-danger btn-sm", t("حذف"));
        deleteBtn.type = "button";
        deleteBtn.addEventListener("click", function () { deleteInbound(inbound); });
        group.appendChild(toggleBtn);
        group.appendChild(editBtn);
        group.appendChild(deleteBtn);
        foot.appendChild(group);
      } else if (inbound.modeOrigin === "auto") {
        foot.appendChild(badge("قفل AUTO", "neutral"));
      } else {
        foot.appendChild(make("span", "muted", t("فقط در PRO")));
      }
      card.appendChild(foot);
      list.appendChild(card);
    });
  }

  function startEditInbound(inbound) {
    editingInboundId = inbound.id;
    if ($("inboundFormTitle")) $("inboundFormTitle").textContent = t("ویرایش اتصال");
    if ($("inboundServer")) { $("inboundServer").value = inbound.serverId; $("inboundServer").disabled = true; }
    if ($("inboundTag")) $("inboundTag").value = inbound.tag;
    if ($("inboundPort")) $("inboundPort").value = String(inbound.listenPort);
    let sni = DEFAULT_SNI;
    try { sni = new URL(inbound.link).searchParams.get("sni") || DEFAULT_SNI; } catch (e) { sni = DEFAULT_SNI; }
    if ($("inboundSni")) $("inboundSni").value = sni;
    setButtonLabel($("inboundSubmit"), "ذخیره تغییرات");
    if ($("inboundCancel")) $("inboundCancel").hidden = false;
    if ($("inboundMessage")) $("inboundMessage").hidden = true;
    navigate("inbounds");
    const tag = $("inboundTag");
    if (tag) { tag.focus(); tag.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }

  async function toggleInbound(inbound, btn) {
    if (btn) btn.disabled = true;
    try {
      const data = await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "PUT", body: { enabled: !inbound.enabled } });
      toast(data.inbound && data.inbound.enabled ? "اتصال فعال شد." : "اتصال غیرفعال شد.", "ok");
      await refreshAll(true);
    } catch (e) {
      toast(errText(e), "error");
      if (btn) btn.disabled = false;
    }
  }

  async function deleteInbound(inbound) {
    const ok = await confirmDialog({
      title: "حذف اتصال",
      message: L("اتصال «", "Connection \"") + inbound.tag + L("» از پنل حذف شود؟", "\" be deleted from the panel?"),
      note: "برای حذف از سرور، کانفیگ را اعمال کن.",
      confirmLabel: "حذف",
      danger: true,
    });
    if (!ok) return;
    try {
      await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "DELETE" });
      if (editingInboundId === inbound.id) resetProForm();
      toast("اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.", "ok");
      await refreshAll(true);
    } catch (e) { toast(errText(e), "error"); }
  }

  async function copyText(value, okMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const area = document.createElement("textarea");
        area.value = value;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (!ok) throw new Error("copy failed");
      }
      toast(okMessage || "کپی شد.", "ok");
    } catch (e) { toast("کپی لینک ممکن نشد. لینک را دستی انتخاب و کپی کن.", "error"); }
  }
  async function copyLink(link) {
    await copyText(link, "لینک اتصال کپی شد. آن را محرمانه نگه دار.");
  }

  /* ---------- Users ---------- */
  function openUserModal(user) {
    editingUserId = user ? user.id : null;
    if ($("userFormTitle")) $("userFormTitle").textContent = t(user ? "ویرایش کاربر" : "ساخت کاربر جدید");
    setButtonLabel($("userSubmit"), user ? "ذخیره تغییرات" : "ایجاد کاربر");
    if ($("userSubmit")) $("userSubmit").disabled = false;
    if ($("userName")) $("userName").value = user ? user.name : "";
    if ($("userQuota")) $("userQuota").value = user && user.quotaBytes !== null && user.quotaBytes !== undefined
      ? String(Math.round((user.quotaBytes / GB) * 100) / 100)
      : "";
    if ($("userExpiry")) $("userExpiry").value = user ? dateInputValue(user.expiresAt) : "";
    if ($("userMessage")) { $("userMessage").hidden = true; $("userMessage").textContent = ""; }
    ["userName", "userQuota", "userExpiry"].forEach(function (id) { if ($(id)) $(id).removeAttribute("aria-invalid"); });
    populateUserInboundSelect(user ? user.inboundId : "");
    openModal("userModal", document.activeElement, $("userName"));
  }
  function closeUserModal() {
    editingUserId = null;
    hideModal("userModal");
  }

  function populateUserInboundSelect(selectedId) {
    const select = $("userInbound");
    if (!select) return;
    select.textContent = "";
    const inbounds = state.inbounds || [];
    inbounds.forEach(function (inbound) {
      const option = document.createElement("option");
      option.value = inbound.id;
      option.textContent = (inbound.serverName || "") + " · " + inbound.tag + " · " + inbound.listenPort;
      select.appendChild(option);
    });
    if (!inbounds.length) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = t("هنوز اینباندی ساخته نشده است. اول از صفحه اینباندها یکی بساز.");
      select.appendChild(option);
    }
    const wanted = selectedId || state.lastUserInbound || "";
    if (inbounds.some(function (i) { return i.id === wanted; })) select.value = wanted;
    else if (inbounds.length) select.value = inbounds[0].id;
    select.disabled = Boolean(editingUserId) || inbounds.length === 0;
    if ($("userSubmit")) $("userSubmit").disabled = inbounds.length === 0;
  }

  function buildUserCard(user) {
    const st = userStatus(user);
    const card = make("article", "user-card" + (st.active ? "" : " off"));
    card.dataset.userId = user.id;

    const head = make("header", "user-head");
    const idBox = make("div", "user-id");
    idBox.appendChild(make("span", "dot " + st.level));
    const idText = make("div", "user-id-text");
    const name = make("span", "user-name" + (/^[\x20-\x7e]+$/.test(user.name) ? "" : " fa"), user.name);
    name.setAttribute("dir", "auto");
    idText.appendChild(name);
    const sub = make("span", "user-sub", String(user.protocol || "").toUpperCase() + " · " + user.inboundTag + " · " + (user.serverName || user.serverHost || "—"));
    sub.setAttribute("dir", "auto");
    idText.appendChild(sub);
    idBox.appendChild(idText);
    head.appendChild(idBox);

    const toggle = make("button", "user-toggle" + (user.enabled ? " on" : ""));
    toggle.type = "button";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-checked", user.enabled ? "true" : "false");
    toggle.setAttribute("aria-label", L("تغییر وضعیت کاربر ", "Toggle user ") + user.name);
    toggle.appendChild(make("span", "toggle-knob"));
    toggle.addEventListener("click", function () { toggleUser(user, toggle); });
    head.appendChild(toggle);
    card.appendChild(head);

    const volume = make("div", "user-volume");
    const volumeRow = make("div", "user-volume-row");
    volumeRow.appendChild(make("span", "user-volume-label", t("حجم مصرفی")));
    const valueClass = "user-volume-value" + (st.overQuota ? " danger" : user.quotaBytes !== null && st.percent >= 85 ? " warn" : "");
    const valueWrap = make("span", valueClass);
    if (user.quotaBytes !== null && user.quotaBytes !== undefined) {
      const mono = make("span", "mono", fmtGb(user.usedBytes) + " / " + fmtGb(user.quotaBytes) + " GB");
      valueWrap.appendChild(mono);
    } else {
      valueWrap.appendChild(make("span", "mono", fmtGb(user.usedBytes) + " GB"));
      valueWrap.appendChild(make("span", "user-volume-extra", " · " + L("نامحدود", "Unlimited")));
    }
    volumeRow.appendChild(valueWrap);
    volume.appendChild(volumeRow);
    const progress = make("div", "progress");
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-valuenow", String(Math.round(user.quotaBytes ? st.percent : 0)));
    progress.setAttribute("aria-label", L("حجم مصرفی ", "Used volume ") + user.name);
    const bar = make("div", "progress-bar" + (st.overQuota ? " danger" : user.quotaBytes !== null && st.percent >= 85 ? " warn" : ""));
    bar.style.width = (user.quotaBytes ? st.percent : 0) + "%";
    progress.appendChild(bar);
    volume.appendChild(progress);
    card.appendChild(volume);

    const foot = make("footer", "user-foot");
    const expiry = make("div", "user-expiry" + (st.level !== "ok" ? " " + st.level : ""));
    expiry.appendChild(icon("clock", "ic-sm"));
    let expiryText;
    if (st.expired) expiryText = t("منقضی شده");
    else if (!user.enabled && (user.disabledReason === "quota" || st.overQuota)) expiryText = t("اتمام حجم");
    else if (!user.enabled) expiryText = t("غیرفعال");
    else if (!user.expiresAt) expiryText = t("بدون انقضا");
    else if (st.days !== null && st.days <= 1) expiryText = t("کمتر از ۱ روز مانده");
    else expiryText = num(st.days) + " " + L("روز مانده", "days left");
    expiry.appendChild(make("span", "", expiryText));
    foot.appendChild(expiry);

    const actions = make("div", "user-actions");
    const qrBtn = make("button", "btn btn-ghost btn-sm", "QR");
    qrBtn.type = "button";
    qrBtn.setAttribute("aria-label", L("نمایش QR کاربر ", "Show QR for user ") + user.name);
    qrBtn.addEventListener("click", function () { openQrModal(user); });
    actions.appendChild(qrBtn);

    const subBtn = make("button", "btn btn-soft btn-sm", t("لینک اشتراک"));
    subBtn.type = "button";
    subBtn.addEventListener("click", function () {
      copyText(user.subscriptionUrl, "لینک اشتراک کپی شد. آن را محرمانه نگه دار.");
    });
    actions.appendChild(subBtn);

    const linkBtn = make("button", "btn btn-ghost btn-sm", t("لینک اتصال"));
    linkBtn.type = "button";
    if (!user.link) linkBtn.disabled = true;
    linkBtn.addEventListener("click", function () {
      if (user.link) copyText(user.link, "لینک اتصال کپی شد. آن را محرمانه نگه دار.");
    });
    actions.appendChild(linkBtn);

    const editBtn = make("button", "btn btn-ghost btn-sm", t("ویرایش"));
    editBtn.type = "button";
    editBtn.addEventListener("click", function () { openUserModal(user); });
    actions.appendChild(editBtn);

    const resetBtn = make("button", "btn btn-ghost btn-sm", t("ریست ترافیک"));
    resetBtn.type = "button";
    resetBtn.addEventListener("click", function () { resetUser(user, resetBtn); });
    actions.appendChild(resetBtn);

    const deleteBtn = make("button", "btn btn-danger btn-sm", t("حذف"));
    deleteBtn.type = "button";
    deleteBtn.addEventListener("click", function () { deleteUser(user); });
    actions.appendChild(deleteBtn);
    foot.appendChild(actions);
    card.appendChild(foot);
    return card;
  }

  function renderUsers() {
    const list = $("usersList");
    if (!list) return;
    list.textContent = "";
    const stateWrap = $("usersState");
    const empty = $("usersEmpty");
    if (state.loading.users && !state.users.length) {
      if (empty) empty.hidden = true;
      setState(stateWrap, null);
      listSkeleton(list, 3);
      return;
    }
    if (state.errors.users) {
      if (empty) empty.hidden = true;
      setState(stateWrap, stateBlock("بارگذاری کاربران ممکن نشد.", { kind: "error", title: "بارگذاری کاربران ممکن نشد.", onRetry: loadUsers }));
      return;
    }
    setState(stateWrap, null);
    const users = state.users || [];
    const searching = Boolean((state.userSearch || "").trim());
    if (empty) {
      empty.hidden = users.length > 0;
      empty.textContent = searching ? t("کاربری پیدا نشد.") : t("هنوز کاربری ساخته نشده است.");
    }
    if ($("usersCount")) {
      $("usersCount").textContent = isEn()
        ? num(users.length) + " " + (users.length === 1 ? "user" : "users")
        : num(users.length) + " کاربر";
    }
    users.forEach(function (user) { list.appendChild(buildUserCard(user)); });
  }

  async function loadUsers() {
    const seq = ++usersReq;
    try {
      const input = $("userSearch");
      const search = input ? input.value.trim() : "";
      state.userSearch = search;
      if (!state.users.length) { state.loading.users = true; renderUsers(); }
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const data = await api("/api/users" + (params.toString() ? "?" + params.toString() : ""));
      if (seq !== usersReq) return;
      state.users = data.users || [];
      if (!search) { state.usersAll = state.users.slice(); delete state.errors.usersSummary; }
      delete state.errors.users;
      state.loading.users = false;
      renderUsers();
      renderUserStats();
      renderStats();
    } catch (e) {
      if (seq !== usersReq) return;
      state.loading.users = false;
      state.errors.users = e.raw || e.message;
      renderUsers();
    }
  }

  function openQrModal(user) {
    if (!user || !user.subscriptionUrl) return;
    qrUser = user;
    if ($("qrModalUser")) $("qrModalUser").textContent = user.name;
    if ($("qrModalUrl")) $("qrModalUrl").textContent = user.subscriptionUrl;
    const box = $("qrBox");
    if (box) {
      try { box.innerHTML = window.makeQrSvg ? window.makeQrSvg(user.subscriptionUrl) : ""; }
      catch (e) { box.textContent = ""; }
    }
    const copyLinkBtn = $("qrCopyLink");
    if (copyLinkBtn) copyLinkBtn.disabled = !user.link;
    openModal("qrModal", document.activeElement, $("qrCloseBtn"));
  }

  async function toggleUser(user, btn) {
    if (btn) btn.disabled = true;
    try {
      const data = await api("/api/users/" + encodeURIComponent(user.id), { method: "PUT", body: { enabled: !user.enabled } });
      toast(data.user && data.user.enabled ? "کاربر فعال شد." : "کاربر غیرفعال شد.", "ok");
      await loadUsers();
      loadAllUsers();
    } catch (e) {
      toast(errText(e), "error");
      if (btn) btn.disabled = false;
    }
  }

  async function resetUser(user, btn) {
    const ok = await confirmDialog({
      title: "ریست ترافیک",
      message: L("ریست ترافیک «", "Reset traffic for \"") + user.name + L("» انجام شود؟", "\"?"),
      note: "شمارنده هسته در اولین اتصال صفر می‌شود.",
      confirmLabel: "ریست ترافیک",
      danger: true,
    });
    if (!ok) return;
    if (btn) btn.disabled = true;
    try {
      const data = await api("/api/users/" + encodeURIComponent(user.id) + "/reset-traffic", { method: "POST", body: {} });
      let message = t("ترافیک ریست شد.");
      if (!data.statsReset) message += " " + t("شمارنده هسته در اولین اتصال صفر می‌شود.");
      toast(message, "ok");
      await loadUsers();
      loadAllUsers();
    } catch (e) {
      toast(errText(e), "error");
      if (btn) btn.disabled = false;
    }
  }

  async function deleteUser(user) {
    const ok = await confirmDialog({
      title: "حذف کاربر",
      message: L("کاربر «", "User \"") + user.name + L("» حذف شود؟", "\" be deleted?"),
      note: "این کار قابل بازگشت نیست.",
      confirmLabel: "حذف",
      danger: true,
    });
    if (!ok) return;
    try {
      await api("/api/users/" + encodeURIComponent(user.id), { method: "DELETE" });
      toast("کاربر حذف شد.", "ok");
      await loadUsers();
      loadAllUsers();
    } catch (e) { toast(errText(e), "error"); }
  }

  /* ---------- Servers ---------- */
  function renderServers() {
    const lists = [$("serverCards"), $("serversList")];
    const servers = state.servers || [];
    const dashboardLoading = state.loading.dashboard;
    const error = state.errors.dashboard ? "بارگذاری سرورها ممکن نشد." : "";
    const emptyMain = $("serversEmpty");
    const emptyPage = $("serversEmpty2");
    if (emptyMain) emptyMain.hidden = dashboardLoading || Boolean(error) || servers.length > 0;
    if (emptyPage) emptyPage.hidden = dashboardLoading || Boolean(error) || servers.length > 0;

    lists.forEach(function (list, index) {
      if (!list) return;
      list.textContent = "";
      const full = index === 1;
      const stateWrap = full ? $("serversState") : null;
      if (dashboardLoading) {
        if (stateWrap) setState(stateWrap, null);
        listSkeleton(list, full ? 2 : 1);
        return;
      }
      if (error) {
        if (stateWrap) setState(stateWrap, stateBlock(error, { kind: "error", title: error, onRetry: function () { refreshAll(); } }));
        return;
      }
      if (stateWrap) setState(stateWrap, null);
      servers.forEach(function (server) { list.appendChild(buildServerCard(server, full)); });
    });
  }

  function buildServerCard(server, full) {
    const info = STATUS[server.status] || { label: server.status, cls: "warn" };
    const card = make("article", "item-card server-card");

    const local = server.transport === "local";
    const head = make("header", "item-head");
    const idBox = make("div", "item-id");
    idBox.appendChild(make("span", "dot " + info.cls));
    const idText = make("div", "item-id-text");
    idText.appendChild(make("span", "item-title", server.name));
    const localAddress = local ? server.host + (server.publicPort ? ":" + server.publicPort : "") : server.host + ":" + server.sshPort;
    const host = make("span", "item-sub", localAddress);
    host.setAttribute("dir", "ltr");
    idText.appendChild(host);
    idBox.appendChild(idText);
    head.appendChild(idBox);
    const badges = make("div", "item-badges");
    if (local) badges.appendChild(badge("محلی", "neutral"));
    badges.appendChild(badge(info.label, info.cls));
    head.appendChild(badges);
    card.appendChild(head);

    const meta = make("div", "item-meta");
    if (local) {
      const localChip = make("span", "chip");
      localChip.appendChild(make("span", "", t("نوع مدیریت")));
      localChip.appendChild(make("span", "", t("میزبان محلی بدون SSH")));
      meta.appendChild(localChip);
    } else {
      const userChip = make("span", "chip");
      userChip.appendChild(make("span", "", t("کاربر SSH")));
      const userVal = make("span", "mono", server.sshUser || "—");
      userVal.setAttribute("dir", "ltr");
      userChip.appendChild(userVal);
      meta.appendChild(userChip);

      const authChip = make("span", "chip");
      authChip.appendChild(make("span", "", t("روش ورود")));
      authChip.appendChild(make("span", "", t(server.authType === "key" ? "کلید خصوصی" : "رمز عبور")));
      meta.appendChild(authChip);
    }

    const testChip = make("span", "chip");
    if (server.lastCheckedAt) {
      testChip.appendChild(make("span", "", t("آخرین تست")));
      testChip.appendChild(make("span", "time-cell", faTime(server.lastCheckedAt)));
    } else {
      testChip.appendChild(make("span", "", t("تست نشده")));
    }
    meta.appendChild(testChip);
    card.appendChild(meta);

    const foot = make("footer", "item-foot");
    foot.appendChild(make("div", "item-foot-meta"));
    const group = make("div", "action-group");
    const testBtn = make("button", "btn btn-ghost btn-sm", t("تست اتصال"));
    testBtn.type = "button";
    testBtn.addEventListener("click", function () { testServer(server, testBtn); });
    group.appendChild(testBtn);

    if (full) {
      const hasAuto = (state.inbounds || []).some(function (inbound) { return inbound.serverId === server.id && inbound.modeOrigin === "auto"; });
      const autoBtn = make("button", "btn btn-primary btn-sm", t(hasAuto ? "AUTO فعال" : "راه‌اندازی AUTO"));
      autoBtn.type = "button";
      autoBtn.disabled = hasAuto;
      if (!hasAuto) autoBtn.addEventListener("click", function () { autoSetup(server, autoBtn); });
      group.appendChild(autoBtn);
    }
    foot.appendChild(group);
    card.appendChild(foot);
    return card;
  }

  function setBusy(btn, busy, loadingKey) {
    if (!btn) return;
    const label = btn.querySelector(".btn-label") || btn;
    if (busy) {
      btn.dataset.idleLabel = label.textContent;
      if (loadingKey) label.textContent = t(loadingKey);
      btn.disabled = true;
      btn.classList.add("is-loading");
    } else {
      if (btn.dataset.idleLabel) label.textContent = btn.dataset.idleLabel;
      btn.disabled = false;
      btn.classList.remove("is-loading");
    }
  }

  async function autoSetup(server, btn) {
    if (btn) { btn.disabled = true; btn.classList.add("is-loading"); btn.textContent = t("در حال راه‌اندازی…"); }
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/auto-setup", { method: "POST", body: {}, timeoutMs: 240000 });
      if (data.ok) toast("Xray نصب شد و اتصال AUTO ساخته شد.", "ok");
      else toast((data.error && data.error.message) || t("راه‌اندازی AUTO انجام نشد."), "error");
      await refreshAll(true);
    } catch (e) {
      toast(errText(e), "error");
      if (btn) { btn.disabled = false; btn.classList.remove("is-loading"); btn.textContent = t("راه‌اندازی AUTO"); }
    }
  }

  async function testServer(server, btn) {
    const old = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.classList.add("is-loading"); btn.textContent = t("در حال تست…"); }
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/test", { method: "POST", body: {} });
      if (data.ok) toast(t("اتصال برقرار شد (") + num(data.latencyMs) + t(" میلی‌ثانیه)."), "ok");
      else toast((data.error && t(data.error.message)) || t("تست اتصال انجام نشد."), "error");
      await refreshAll(true);
    } catch (e) {
      toast(errText(e), "error");
      if (btn) { btn.disabled = false; btn.classList.remove("is-loading"); btn.textContent = old; }
    }
  }

  async function testAll() {
    const servers = state.servers || [];
    if (!servers.length) { toast("سروری برای تست نیست.", "error"); return; }
    const btn = $("qaTestAll");
    if (btn) btn.disabled = true;
    toast(t("در حال تست ") + num(servers.length) + t(" سرور…"), "info", { persistent: true });
    for (const s of servers) {
      try { await api("/api/servers/" + encodeURIComponent(s.id) + "/test", { method: "POST", body: {} }); }
      catch (e) { /* continue */ }
    }
    await refreshAll(true);
    if (btn) btn.disabled = false;
    toast("تست همه انجام شد.", "ok");
  }

  /* ---------- Logs ---------- */
  function renderLogs() {
    renderLogTable($("logsBody"), false, (state.logs || []).slice(0, 8));
  }
  function renderLogsState() {
    const wrap = $("logsState");
    const body = $("logsBody");
    if (!wrap) return;
    if (state.loading.dashboard) {
      setState(wrap, null);
      tableSkeleton(body, 4);
      return;
    }
    if (state.errors.dashboard) {
      if (body) body.textContent = "";
      setState(wrap, stateBlock("بارگذاری رویدادها ممکن نشد.", { kind: "error", title: "بارگذاری رویدادها ممکن نشد.", onRetry: function () { refreshAll(); } }));
      return;
    }
    setState(wrap, null);
    if (!(state.logs || []).length) {
      if (body) body.textContent = "";
      setState(wrap, emptyBlock("هنوز رویدادی ثبت نشده است."));
    }
  }
  function auditFilterActive() {
    const f = state.auditFilter || {};
    return !!(f.category || f.from || f.to);
  }
  function renderAudit() {
    renderLogTable($("auditBody"), true, state.audit || []);
    const pager = $("auditPager");
    const info = $("auditPageInfo");
    const prev = $("auditPrevBtn");
    const next = $("auditNextBtn");
    const meta = state.auditInfo || {};
    const total = meta.total || 0;
    const page = meta.page || 1;
    const pages = meta.totalPages || 1;
    if (pager && info) {
      pager.hidden = total === 0;
      info.textContent = currentLang() === "en"
        ? "Page " + page + " of " + pages + " · " + total + " events"
        : "صفحه " + page + " از " + pages + " · " + total + " رویداد";
      if (prev) prev.disabled = state.loading.audit || page <= 1;
      if (next) next.disabled = state.loading.audit || !meta.hasMore;
    }
    const note = $("auditLimitNote");
    if (note) note.hidden = total <= state.auditPageSize || pages <= 1;
  }
  function renderAuditState() {
    const wrap = $("auditState");
    const body = $("auditBody");
    if (!wrap) return;
    if (state.loading.audit) {
      setState(wrap, null);
      if (!body.children.length) tableSkeleton(body, 4);
      return;
    }
    if (state.errors.audit) {
      if (body) body.textContent = "";
      setState(wrap, stateBlock("بارگذاری لاگ‌ها ممکن نشد.", { kind: "error", title: "بارگذاری لاگ‌ها ممکن نشد.", onRetry: loadAudit }));
      return;
    }
    setState(wrap, null);
    if (!(state.audit || []).length) {
      if (body) body.textContent = "";
      setState(wrap, emptyBlock(auditFilterActive() ? "رویدادی با این فیلترها پیدا نشد." : "هنوز رویدادی ثبت نشده است."));
      const pager = $("auditPager");
      if (pager) pager.hidden = true;
    }
  }

  /* ---------- Backup management ---------- */
  async function loadBackups() {
    try {
      const data = await api("/api/backups");
      state.backups = data.backups || [];
      state.backupsLoaded = true;
      delete state.errors.backups;
    } catch (e) {
      state.errors.backups = e.raw || e.message;
    }
    renderBackups();
  }
  function renderBackups() {
    const list = $("backupsList");
    const wrap = $("backupsState");
    if (!list || !wrap) return;
    list.textContent = "";
    if (!state.backupsLoaded && !state.errors.backups) {
      setState(wrap, null);
      list.appendChild(make("div", "skeleton skeleton-line"));
      list.appendChild(make("div", "skeleton skeleton-line short"));
      return;
    }
    if (state.errors.backups) {
      setState(wrap, stateBlock("بارگذاری بکاپ‌ها ممکن نشد.", { kind: "error", title: "بارگذاری بکاپ‌ها ممکن نشد.", onRetry: loadBackups }));
      return;
    }
    setState(wrap, null);
    const backups = state.backups || [];
    if (!backups.length) {
      list.appendChild(make("p", "form-note", t("هنوز بکاپی ساخته نشده است.")));
      return;
    }
    const rows = make("div", "backup-list");
    backups.forEach(function (b) {
      const row = make("div", "backup-row");
      const main = make("div", "backup-row-main");
      const file = make("span", "backup-row-file", b.fileName || "—");
      file.setAttribute("dir", "ltr");
      main.appendChild(file);
      const meta = make("div", "backup-row-meta");
      meta.appendChild(make("span", "", faTime(b.createdAt)));
      meta.appendChild(make("span", "", fmtBytes(b.sizeBytes || 0)));
      if (b.appVersion) meta.appendChild(make("span", "mono", "v" + b.appVersion));
      if (b.schemaVersion !== null && b.schemaVersion !== undefined) meta.appendChild(make("span", "mono", "schema " + b.schemaVersion));
      main.appendChild(meta);
      row.appendChild(main);
      const status = make("span", "badge neutral", t("بررسی نشده"));
      status.dataset.backupStatus = b.fileName || "";
      row.appendChild(status);
      const btn = make("button", "btn btn-ghost btn-sm", t("بررسی سلامت"));
      btn.type = "button";
      btn.dataset.validateBackup = b.fileName || "";
      btn.addEventListener("click", function () { validateBackupFile(b.fileName, btn, status); });
      row.appendChild(btn);
      rows.appendChild(row);
    });
    list.appendChild(rows);
  }
  async function validateBackupFile(fileName, btn, statusEl) {
    if (!fileName || btn.disabled) return;
    setBusy(btn, true, "در حال بررسی…");
    try {
      const data = await api("/api/backups/" + encodeURIComponent(fileName) + "/validate", { method: "POST", body: {} });
      if (statusEl) {
        statusEl.textContent = t(data.ok ? "سالم" : "خراب");
        statusEl.className = "badge " + (data.ok ? "ok" : "danger");
      }
      toast(data.ok ? "بکاپ سالم است." : "بکاپ سالم نیست.", data.ok ? "ok" : "error");
    } catch (e) {
      toast(errText(e), "error");
    } finally {
      setBusy(btn, false);
    }
  }
  async function createBackupNow(btn) {
    const ok = await confirmDialog({
      title: "ساخت بکاپ",
      message: "از پایگاه داده فعلی یک بکاپ کامل ساخته شود؟",
      confirmLabel: "ساخت بکاپ",
      danger: false,
    });
    if (!ok) return;
    if (btn) {
      setBusy(btn, true, "در حال ساخت…");
      btn.disabled = true;
    }
    try {
      const data = await api("/api/backups", { method: "POST", body: {} });
      toast("بکاپ ساخته شد.", "ok");
      if (data.backup && data.backup.fileName) {
        state.backups = [data.backup].concat((state.backups || []).filter(function (b) { return b.fileName !== data.backup.fileName; }));
        state.backupsLoaded = true;
        renderBackups();
      }
      loadMeta();
      loadAudit();
    } catch (e) {
      toast(errText(e), "error");
    } finally {
      if (btn) setBusy(btn, false);
    }
  }

  function renderLogTable(body, withIp, logs) {
    if (!body) return;
    body.textContent = "";
    logs.forEach(function (log) {
      const tr = document.createElement("tr");
      tr.appendChild(cell(faTime(log.createdAt), "time-cell muted", "زمان"));
      const actor = cell(log.actor || "system", "mono", "کاربر");
      actor.setAttribute("dir", "ltr");
      tr.appendChild(actor);
      const actionTd = document.createElement("td");
      actionTd.dataset.label = t("عملیات");
      const failed = /failed/i.test(log.action || "");
      const label = ACTION_LABELS[log.action] ? t(ACTION_LABELS[log.action]) : log.action;
      actionTd.appendChild(badge(label, failed ? "danger" : "ok"));
      tr.appendChild(actionTd);
      const target = log.targetType ? log.targetType + (log.targetId ? " · " + String(log.targetId).slice(0, 8) : "") : "—";
      const targetCell = cell(target, "mono muted", "هدف");
      targetCell.setAttribute("dir", "ltr");
      tr.appendChild(targetCell);
      if (withIp) tr.appendChild(cell(log.ip || "—", "mono muted", "IP"));
      body.appendChild(tr);
    });
  }

  /* ---------- Settings ---------- */
  function renderSettingsMeta() {
    const body = $("settingsMeta");
    if (!body) return;
    body.textContent = "";
    if (state.errors.meta && !state.meta) {
      body.appendChild(stateBlock(state.errors.meta, { kind: "error", title: "اطلاعات نسخه و بکاپ در دسترس نیست.", onRetry: loadMeta }));
      return;
    }
    if (!state.meta) { skeletonLines(body, 2); return; }
    const dl = make("dl", "facts");
    const nameWrap = factValue("TERMINAL Panel", true);
    nameWrap.setAttribute("dir", "ltr");
    dl.appendChild(factRow("نام برنامه", nameWrap));
    const versionWrap = make("span", "fact-value-wrap");
    versionWrap.appendChild(make("span", "mono", "v" + (state.meta.version || "—")));
    dl.appendChild(factRow("نسخه برنامه", versionWrap));
    if (state.storage) {
      const info = STORAGE_STATUS[state.storage.status] || { label: "—", cls: "neutral" };
      dl.appendChild(factRow("وضعیت ذخیره‌سازی", badge(info.label, info.cls)));
    }
    if (state.meta.localXray) {
      const lx = state.meta.localXray;
      dl.appendChild(factRow("وضعیت Xray محلی", badge(lx.enabled ? "فعال" : "غیرفعال", lx.enabled ? "ok" : "neutral")));
      dl.appendChild(factRow("پورت پیش‌فرض Xray", factValue(String(lx.port || "—"), true)));
      dl.appendChild(factRow("باینری Xray", badge(lx.binaryInstalled ? "نصب است" : "نصب نیست", lx.binaryInstalled ? "ok" : "warn")));
      (lx.processes || []).forEach(function (proc) {
        const wrap = make("span", "fact-value-wrap");
        wrap.appendChild(make("span", "", proc.name || proc.serverId));
        wrap.appendChild(badge(proc.running ? "در حال اجرا" : "متوقف", proc.running ? "ok" : "neutral"));
        if (proc.running && proc.pid) wrap.appendChild(make("span", "mono", "PID " + proc.pid));
        dl.appendChild(factRow("پروسه Xray", wrap));
      });
    }
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { tz = ""; }
    if (tz) {
      const tzWrap = factValue(tz, true);
      tzWrap.setAttribute("dir", "ltr");
      dl.appendChild(factRow("منطقه زمانی دستگاه", tzWrap));
    }
    let sample = "";
    try {
      sample = new Intl.DateTimeFormat(currentLang() === "en" ? "en-US" : "fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    } catch (e) { sample = ""; }
    if (sample) dl.appendChild(factRow("قالب تاریخ و ساعت", factValue(sample, false)));
    body.appendChild(dl);
  }

  async function loadMe() {
    try {
      const data = await api("/api/auth/me");
      const username = data.user && data.user.username ? data.user.username : "";
      if (!username) return;
      if ($("userChip")) $("userChip").textContent = username;
      if ($("sidebarUser")) $("sidebarUser").textContent = username;
      if ($("accountMenuName")) $("accountMenuName").textContent = username;
      if ($("avatarInitial")) $("avatarInitial").textContent = username.slice(0, 1).toUpperCase();
    } catch (e) { /* redirect handled */ }
  }

  async function logout() {
    try { await api("/api/auth/logout", { method: "POST", body: {} }); } catch (e) { /* ignore */ }
    window.location.href = "/login.html";
  }

  /* ---------- Form helpers ---------- */
  function showFormMessage(id, text, kind) {
    const msg = $(id);
    if (!msg) return;
    msg.textContent = t(text);
    msg.className = "message " + (kind || "error");
    msg.hidden = false;
    msg.setAttribute("role", kind === "ok" ? "status" : "alert");
  }
  function hideFormMessage(id) {
    const msg = $(id);
    if (msg) { msg.hidden = true; msg.textContent = ""; }
  }
  function markFields(ids, invalidOnly) {
    ids.forEach(function (id) {
      const el = $(id);
      if (!el) return;
      if (!invalidOnly || !el.value.trim()) el.setAttribute("aria-invalid", "true");
    });
  }
  function clearInvalid(ids) {
    ids.forEach(function (id) { const el = $(id); if (el) el.removeAttribute("aria-invalid"); });
  }

  /* ---------- Event wiring ---------- */
  function wireEvents() {
    const menuBtn = $("menuBtn");
    if (menuBtn) menuBtn.addEventListener("click", function () {
      const sidebar = $("sidebar");
      if (sidebar && sidebar.classList.contains("open")) closeDrawer(true);
      else openDrawer();
    });
    const menuClose = $("menuCloseBtn");
    if (menuClose) menuClose.addEventListener("click", function () { closeDrawer(true); });
    const backdrop = $("drawerBackdrop");
    if (backdrop) backdrop.addEventListener("click", function () { closeDrawer(true); });

    const sidebarToggle = $("sidebarToggle");
    if (sidebarToggle) sidebarToggle.addEventListener("click", function () {
      setCollapsed(!document.body.classList.contains("sidebar-collapsed"), true);
    });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () { navigate(btn.dataset.page); });
    });
    document.addEventListener("click", function (e) {
      const link = e.target.closest("[data-goto]");
      if (link) {
        e.preventDefault();
        navigate(link.dataset.goto);
        return;
      }
      if (!e.target.closest(".account-menu-wrap")) closeAccountMenu(false);
    });

    const accountBtn = $("accountBtn");
    if (accountBtn) accountBtn.addEventListener("click", function () {
      const menu = $("accountMenu");
      setAccountMenu(menu ? menu.hidden : false, false);
    });
    const accountSettings = $("accountSettings");
    if (accountSettings) accountSettings.addEventListener("click", function () { closeAccountMenu(false); navigate("settings"); });
    const accountLogout = $("accountLogout");
    if (accountLogout) accountLogout.addEventListener("click", logout);
    const logoutBtn = $("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);

    document.querySelectorAll(".mode-btn").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const next = btn.dataset.mode;
        if (next === state.mode) return;
        btn.disabled = true;
        try {
          const data = await api("/api/settings/mode", { method: "POST", body: { mode: next } });
          state.mode = data.mode;
          renderMode();
          renderProServers();
          renderInbounds();
          toast(t("حالت کاری به ") + MODE_LABELS[state.mode] + t(" تغییر کرد."), "ok");
          await refreshAll(true);
        } catch (e) { toast(errText(e), "error"); }
        finally { btn.disabled = false; }
      });
    });

    /* Server form */
    function syncServerTransport() {
      const transport = $("serverTransport") ? $("serverTransport").value : "ssh";
      const local = transport === "local";
      if ($("sshFields")) $("sshFields").hidden = local;
      if ($("localFields")) $("localFields").hidden = !local;
    }
    const serverTransport = $("serverTransport");
    if (serverTransport) serverTransport.addEventListener("change", function () {
      hideFormMessage("serverMessage");
      clearInvalid(["serverName", "serverHost", "serverPort", "serverUser", "serverSecret", "localHost", "localPort"]);
      syncServerTransport();
    });
    syncServerTransport();
    const serverAuth = $("serverAuth");
    if (serverAuth) {
      serverAuth.addEventListener("change", function () {
        const isKey = this.value === "key";
        if ($("secretLabel")) $("secretLabel").innerHTML = "";
        if ($("secretLabel")) {
          $("secretLabel").textContent = t(isKey ? "کلید خصوصی SSH" : "رمز SSH");
          const req = make("span", "req", "*");
          req.setAttribute("aria-hidden", "true");
          $("secretLabel").appendChild(document.createTextNode(" "));
          $("secretLabel").appendChild(req);
        }
        if ($("serverSecret")) {
          $("serverSecret").rows = isKey ? 6 : 3;
          $("serverSecret").placeholder = isKey ? "-----BEGIN OPENSSH PRIVATE KEY-----" : "";
        }
      });
    }
    const serverForm = $("serverForm");
    if (serverForm) {
      serverForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (serverForm.dataset.busy) return;
        hideFormMessage("serverMessage");
        const transport = $("serverTransport") ? $("serverTransport").value : "ssh";
        const local = transport === "local";
        const ids = local
          ? ["serverName", "localHost", "localPort"]
          : ["serverName", "serverHost", "serverPort", "serverUser", "serverSecret"];
        clearInvalid(ids);
        let payload;
        if (local) {
          payload = {
            name: $("serverName").value.trim(),
            transport: "local",
          };
          const host = $("localHost") ? $("localHost").value.trim() : "";
          if (host) payload.host = host;
          const localPortRaw = $("localPort") ? $("localPort").value.trim() : "";
          if (localPortRaw) {
            const publicPort = Number(localPortRaw);
            if (!Number.isInteger(publicPort) || publicPort < 1 || publicPort > 65535) {
              const el = $("localPort");
              if (el) el.setAttribute("aria-invalid", "true");
              showFormMessage("serverMessage", "پورت عمومی باید عددی بین ۱ تا ۶۵۵۳۵ باشد.", "error");
              return;
            }
            payload.publicPort = publicPort;
          }
          if (!payload.name) {
            markFields(["serverName"], true);
            showFormMessage("serverMessage", "نام سرور لازم است و حداکثر ۸۰ نویسه است.", "error");
            return;
          }
        } else {
          payload = {
            name: $("serverName").value.trim(),
            transport: "ssh",
            host: $("serverHost").value.trim(),
            sshPort: Number($("serverPort").value),
            sshUser: $("serverUser").value.trim(),
            authType: $("serverAuth").value,
            secret: $("serverSecret").value,
          };
          if (!payload.name || !payload.host || !payload.sshUser || !payload.secret.trim()) {
            markFields(ids, true);
            showFormMessage("serverMessage", "همه فیلدها را پر کن.", "error");
            return;
          }
          if (!Number.isFinite(payload.sshPort) || payload.sshPort < 1 || payload.sshPort > 65535) {
            const el = $("serverPort");
            if (el) el.setAttribute("aria-invalid", "true");
            showFormMessage("serverMessage", "پورت SSH باید عددی بین ۱ تا ۶۵۵۳۵ باشد.", "error");
            return;
          }
        }
        const btn = $("addServerBtn");
        serverForm.dataset.busy = "1";
        setBusy(btn, true, "در حال ثبت…");
        try {
          await api("/api/servers", { method: "POST", body: payload });
          serverForm.reset();
          if ($("serverTransport")) $("serverTransport").value = "ssh";
          if ($("serverPort")) $("serverPort").value = "22";
          if ($("serverUser")) $("serverUser").value = "root";
          if ($("serverAuth")) { $("serverAuth").value = "password"; $("serverAuth").dispatchEvent(new Event("change")); }
          syncServerTransport();
          toast(local ? "میزبان محلی ثبت شد." : "سرور ثبت شد و اطلاعات محرمانه رمزنگاری شد.", "ok");
          await refreshAll(true);
        } catch (e) {
          showFormMessage("serverMessage", errText(e), "error");
        } finally {
          delete serverForm.dataset.busy;
          setBusy(btn, false);
        }
      });
    }

    /* Inbound form */
    const inboundForm = $("inboundForm");
    if (inboundForm) {
      inboundForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (inboundForm.dataset.busy) return;
        hideFormMessage("inboundMessage");
        clearInvalid(["inboundServer", "inboundTag", "inboundPort", "inboundSni"]);
        const serverId = $("inboundServer").value;
        const payload = { tag: $("inboundTag").value.trim(), port: Number($("inboundPort").value), sni: $("inboundSni").value.trim() || DEFAULT_SNI };
        if (!editingInboundId && !serverId) {
          markFields(["inboundServer"], true);
          showFormMessage("inboundMessage", "اول یک سرور ثبت و انتخاب کن.", "error");
          return;
        }
        if (!payload.tag || !payload.port) {
          markFields(["inboundTag", "inboundPort"], true);
          showFormMessage("inboundMessage", "برچسب و پورت را پر کن.", "error");
          return;
        }
        if (!Number.isFinite(payload.port) || payload.port < 1 || payload.port > 65535) {
          markFields(["inboundPort"]);
          showFormMessage("inboundMessage", "پورت باید عددی بین ۱ تا ۶۵۵۳۵ باشد.", "error");
          return;
        }
        const btn = $("inboundSubmit");
        inboundForm.dataset.busy = "1";
        setBusy(btn, true, "در حال ذخیره…");
        try {
          if (editingInboundId) {
            await api("/api/inbounds/" + encodeURIComponent(editingInboundId), { method: "PUT", body: payload });
            toast("اتصال ویرایش شد. برای اعمال، کانفیگ را روی سرور اعمال کن.", "ok");
          } else {
            await api("/api/inbounds", { method: "POST", body: { serverId: serverId, tag: payload.tag, port: payload.port, sni: payload.sni } });
            toast("اتصال ساخته شد. حالا کانفیگ را روی سرور اعمال کن.", "ok");
          }
          await refreshAll(true);
          resetProForm();
          if (serverId && (state.servers || []).some(function (server) { return server.id === serverId; })) {
            if ($("inboundServer")) $("inboundServer").value = serverId;
          }
        } catch (e) {
          showFormMessage("inboundMessage", errText(e), "error");
        } finally {
          delete inboundForm.dataset.busy;
          setBusy(btn, false);
          if (editingInboundId) setButtonLabel(btn, "ذخیره تغییرات");
          else setButtonLabel(btn, "افزودن");
        }
      });
    }
    const inboundCancel = $("inboundCancel");
    if (inboundCancel) inboundCancel.addEventListener("click", function () { resetProForm(); });

    const applyBtn = $("applyBtn");
    if (applyBtn) {
      applyBtn.addEventListener("click", async function () {
        const btn = this;
        const serverId = $("inboundServer").value;
        if (!serverId) { toast("اول یک سرور انتخاب کن.", "error"); return; }
        const oldText = btn.textContent;
        btn.disabled = true;
        btn.textContent = t("در حال اعمال…");
        try {
          const data = await api("/api/servers/" + encodeURIComponent(serverId) + "/apply", { method: "POST", body: {}, timeoutMs: 240000 });
          if (data.ok) toast(t("کانفیگ روی سرور اعمال شد (") + num(data.inboundCount) + t(" اتصال)."), "ok");
          else toast((data.error && t(data.error.message)) || t("اعمال کانفیگ انجام نشد."), "error");
          await refreshAll(true);
        } catch (e) { toast(errText(e), "error"); }
        finally { btn.textContent = oldText; btn.disabled = state.mode !== "pro" || !(state.servers || []).length; }
      });
    }

    const refreshBtn = $("refreshBtn");
    if (refreshBtn) refreshBtn.addEventListener("click", async function () {
      setBusy(refreshBtn, true);
      await refreshAll(true);
      setBusy(refreshBtn, false);
      toast("به‌روزرسانی شد.", state.errors.dashboard ? "error" : "ok");
    });
    const refreshLogsBtn = $("refreshLogsBtn");
    if (refreshLogsBtn) refreshLogsBtn.addEventListener("click", async function () {
      setBusy(refreshLogsBtn, true);
      await Promise.allSettled([loadAudit(), refreshAll(true)]);
      setBusy(refreshLogsBtn, false);
      toast("به‌روزرسانی شد.", state.errors.audit ? "error" : "ok");
    });
    const auditApplyBtn = $("auditApplyBtn");
    if (auditApplyBtn) auditApplyBtn.addEventListener("click", function () {
      state.auditFilter = {
        category: $("auditCategory") ? $("auditCategory").value : "",
        from: $("auditFrom") ? $("auditFrom").value : "",
        to: $("auditTo") ? $("auditTo").value : "",
      };
      state.auditPageSize = $("auditPageSize") ? parseInt($("auditPageSize").value, 10) || 25 : 25;
      state.auditPage = 1;
      loadAudit();
    });
    const auditClearBtn = $("auditClearBtn");
    if (auditClearBtn) auditClearBtn.addEventListener("click", function () {
      if ($("auditCategory")) $("auditCategory").value = "";
      if ($("auditFrom")) $("auditFrom").value = "";
      if ($("auditTo")) $("auditTo").value = "";
      state.auditFilter = { category: "", from: "", to: "" };
      state.auditPage = 1;
      loadAudit();
    });
    const auditPrevBtn = $("auditPrevBtn");
    if (auditPrevBtn) auditPrevBtn.addEventListener("click", function () {
      if (state.auditPage > 1) { state.auditPage -= 1; loadAudit(); }
    });
    const auditNextBtn = $("auditNextBtn");
    if (auditNextBtn) auditNextBtn.addEventListener("click", function () {
      if (state.auditInfo && state.auditInfo.hasMore) { state.auditPage += 1; loadAudit(); }
    });
    const createBackupBtn = $("createBackupBtn");
    if (createBackupBtn) createBackupBtn.addEventListener("click", function () { createBackupNow(createBackupBtn); });
    const refreshSystemBtn = $("refreshSystemBtn");
    if (refreshSystemBtn) refreshSystemBtn.addEventListener("click", function () { loadSystem(); });

    const qaAddServer = $("qaAddServer");
    if (qaAddServer) qaAddServer.addEventListener("click", function () { navigate("servers"); });
    const qaAddInbound = $("qaAddInbound");
    if (qaAddInbound) qaAddInbound.addEventListener("click", function () { navigate("inbounds"); });
    const qaTestAll = $("qaTestAll");
    if (qaTestAll) qaTestAll.addEventListener("click", testAll);

    /* Settings forms */
    const usernameForm = $("usernameForm");
    if (usernameForm) {
      usernameForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (usernameForm.dataset.busy) return;
        hideFormMessage("usernameMessage");
        const ids = ["usernameCurrentPass", "newUsername"];
        clearInvalid(ids);
        const currentPassword = $("usernameCurrentPass").value;
        const newUsername = $("newUsername").value.trim();
        if (!currentPassword || !newUsername) {
          markFields(ids, true);
          showFormMessage("usernameMessage", "همه فیلدها را پر کن.", "error");
          return;
        }
        const btn = $("usernameSubmit");
        usernameForm.dataset.busy = "1";
        setBusy(btn, true, "در حال ذخیره…");
        try {
          const data = await api("/api/settings/username", { method: "POST", body: { currentPassword: currentPassword, newUsername: newUsername } });
          if (data.user && data.user.username) {
            if ($("userChip")) $("userChip").textContent = data.user.username;
            if ($("sidebarUser")) $("sidebarUser").textContent = data.user.username;
            if ($("accountMenuName")) $("accountMenuName").textContent = data.user.username;
            if ($("avatarInitial")) $("avatarInitial").textContent = data.user.username.slice(0, 1).toUpperCase();
          }
          usernameForm.reset();
          showFormMessage("usernameMessage", "نام کاربری تغییر کرد.", "ok");
          toast("نام کاربری تغییر کرد.", "ok");
        } catch (e) {
          showFormMessage("usernameMessage", errText(e), "error");
        } finally {
          delete usernameForm.dataset.busy;
          setBusy(btn, false);
        }
      });
    }

    const passwordForm = $("passwordForm");
    if (passwordForm) {
      passwordForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (passwordForm.dataset.busy) return;
        hideFormMessage("passwordMessage");
        const ids = ["passwordCurrentPass", "newPassword", "confirmPassword"];
        clearInvalid(ids);
        const currentPassword = $("passwordCurrentPass").value;
        const newPassword = $("newPassword").value;
        const confirmPassword = $("confirmPassword").value;
        if (!currentPassword || !newPassword || !confirmPassword) {
          markFields(ids, true);
          showFormMessage("passwordMessage", "همه فیلدها را پر کن.", "error");
          return;
        }
        if (newPassword.length < 10) {
          markFields(["newPassword"]);
          showFormMessage("passwordMessage", "رمز عبور باید حداقل ۱۰ نویسه باشد.", "error");
          return;
        }
        if (newPassword !== confirmPassword) {
          markFields(["confirmPassword"]);
          showFormMessage("passwordMessage", "رمز عبور جدید و تکرار آن یکسان نیست.", "error");
          return;
        }
        const btn = $("passwordSubmit");
        passwordForm.dataset.busy = "1";
        setBusy(btn, true, "در حال ذخیره…");
        try {
          await api("/api/settings/password", { method: "POST", body: { currentPassword: currentPassword, newPassword: newPassword } });
          passwordForm.reset();
          showFormMessage("passwordMessage", "رمز عبور تغییر کرد.", "ok");
          toast("رمز عبور تغییر کرد.", "ok");
        } catch (e) {
          showFormMessage("passwordMessage", errText(e), "error");
        } finally {
          delete passwordForm.dataset.busy;
          setBusy(btn, false);
        }
      });
    }

    /* Users */
    const addUserBtn = $("addUserBtn");
    if (addUserBtn) addUserBtn.addEventListener("click", function () { openUserModal(null); });
    const userCloseBtn = $("userCloseBtn");
    if (userCloseBtn) userCloseBtn.addEventListener("click", closeUserModal);
    const userCancel = $("userCancel");
    if (userCancel) userCancel.addEventListener("click", closeUserModal);
    const userForm = $("userForm");
    if (userForm) {
      userForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (userForm.dataset.busy) return;
        hideFormMessage("userMessage");
        clearInvalid(["userInbound", "userName", "userQuota", "userExpiry"]);
        const inboundId = $("userInbound").value;
        const name = $("userName").value.trim();
        const quotaRaw = $("userQuota").value.trim();
        const expiryRaw = $("userExpiry").value;
        if (!editingUserId && !inboundId) {
          markFields(["userInbound"], true);
          return showFormMessage("userMessage", "اول یک اینباند انتخاب کن.", "error");
        }
        if (!name) {
          markFields(["userName"], true);
          return showFormMessage("userMessage", "نام کاربر را وارد کن.", "error");
        }
        let quotaBytes = null;
        if (quotaRaw !== "") {
          const gb = Number(quotaRaw);
          if (!Number.isFinite(gb) || gb <= 0) {
            markFields(["userQuota"]);
            return showFormMessage("userMessage", "حجم باید عدد مثبت باشد.", "error");
          }
          quotaBytes = Math.round(gb * GB);
        }
        let expiresAt = null;
        if (expiryRaw) {
          const date = new Date(expiryRaw + "T23:59:59");
          if (isNaN(date.getTime())) {
            markFields(["userExpiry"]);
            return showFormMessage("userMessage", "تاریخ انقضا درست نیست.", "error");
          }
          expiresAt = date.toISOString();
        }
        const btn = $("userSubmit");
        userForm.dataset.busy = "1";
        setBusy(btn, true, "در حال ذخیره…");
        try {
          if (editingUserId) {
            await api("/api/users/" + encodeURIComponent(editingUserId), { method: "PUT", body: { name: name, quotaBytes: quotaBytes, expiresAt: expiresAt } });
            toast("کاربر ویرایش شد.", "ok");
          } else {
            await api("/api/users", { method: "POST", body: { inboundId: inboundId, name: name, quotaBytes: quotaBytes, expiresAt: expiresAt } });
            state.lastUserInbound = inboundId;
            toast("کاربر ساخته شد.", "ok");
          }
          delete userForm.dataset.busy;
          setBusy(btn, false);
          closeUserModal();
          await loadUsers();
          loadAllUsers();
        } catch (e) {
          delete userForm.dataset.busy;
          setBusy(btn, false);
          showFormMessage("userMessage", errText(e), "error");
          if (editingUserId) setButtonLabel(btn, "ذخیره تغییرات");
          else setButtonLabel(btn, "ایجاد کاربر");
        }
      });
    }

    /* QR modal */
    const qrModal = $("qrModal");
    if (qrModal) qrModal.addEventListener("click", function (e) { if (e.target === qrModal) hideModal("qrModal"); });
    const qrCloseBtn = $("qrCloseBtn");
    if (qrCloseBtn) qrCloseBtn.addEventListener("click", function () { hideModal("qrModal"); });
    const qrCopySub = $("qrCopySub");
    if (qrCopySub) qrCopySub.addEventListener("click", function () {
      if (qrUser && qrUser.subscriptionUrl) copyText(qrUser.subscriptionUrl, "لینک اشتراک کپی شد. آن را محرمانه نگه دار.");
    });
    const qrCopyLink = $("qrCopyLink");
    if (qrCopyLink) qrCopyLink.addEventListener("click", function () {
      if (qrUser && qrUser.link) copyText(qrUser.link, "لینک اتصال کپی شد. آن را محرمانه نگه دار.");
    });

    /* User modal backdrop click */
    const userModal = $("userModal");
    if (userModal) userModal.addEventListener("click", function (e) { if (e.target === userModal) closeUserModal(); });

    /* Confirm dialog */
    const confirmModal = $("confirmModal");
    if (confirmModal) confirmModal.addEventListener("click", function (e) { if (e.target === confirmModal) settleConfirm(false); });
    const confirmOk = $("confirmOk");
    if (confirmOk) confirmOk.addEventListener("click", function () { settleConfirm(true); });
    const confirmCancel = $("confirmCancel");
    if (confirmCancel) confirmCancel.addEventListener("click", function () { settleConfirm(false); });
    const confirmClose = $("confirmCloseBtn");
    if (confirmClose) confirmClose.addEventListener("click", function () { settleConfirm(false); });

    /* User search */
    const userSearch = $("userSearch");
    let searchTimer = null;
    if (userSearch) {
      userSearch.addEventListener("input", function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadUsers, 250);
      });
    }

    /* Global keyboard handling */
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (confirmResolver) { e.preventDefault(); settleConfirm(false); return; }
        const top = topModal();
        if (top) {
          e.preventDefault();
          if (top.id === "qrModal") hideModal("qrModal");
          else if (top.id === "userModal") closeUserModal();
          return;
        }
        const menu = $("accountMenu");
        if (menu && !menu.hidden) { e.preventDefault(); closeAccountMenu(true); return; }
        const sidebar = $("sidebar");
        if (sidebar && sidebar.classList.contains("open")) { e.preventDefault(); closeDrawer(true); }
        return;
      }
      if (e.key === "Tab") {
        const top = topModal();
        if (top) {
          const items = focusables(top);
          if (!items.length) return;
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          return;
        }
        const sidebar = $("sidebar");
        if (sidebar && sidebar.classList.contains("open") && isMobile()) {
          const items = focusables(sidebar);
          if (!items.length) return;
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
    });

    window.addEventListener("popstate", function () { showPage(pageFromHash(), { focus: false, updateHash: false }); });
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", syncSidebarInert);

    window.addEventListener("terminal:theme", function () { drawTrafficChart(); });
    window.addEventListener("terminal:lang", function () {
      renderMode();
      renderProServers();
      renderServers();
      renderInbounds();
      renderLogs();
      renderLogsState();
      renderAudit();
      renderAuditState();
      renderUsers();
      renderStats();
      renderStorage();
      renderBackup();
      renderUserStats();
      renderWarnings();
      renderSettingsMeta();
      renderBackups();
      renderSystem();
      drawTrafficChart();
      const st = $("sidebarToggle");
      if (st) st.setAttribute("aria-label", t(document.body.classList.contains("sidebar-collapsed") ? "باز کردن نوار کناری" : "جمع کردن نوار کناری"));
    });
    let resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(drawTrafficChart, 120);
    });
  }

  /* ---------- Init ---------- */
  function init() {
    initSidebarCollapse();
    wireEvents();
    const initial = pageFromHash();
    syncSidebarInert();
    showPage(initial, { focus: false, updateHash: false });
    loadMe();
    refreshAll(true);
    if (sysTimer) clearInterval(sysTimer);
    sysTimer = setInterval(function () { if (currentPage === "dashboard") loadSystem(); }, 4000);
  }

  init();
})();
