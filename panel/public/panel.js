(function () {
  "use strict";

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
  const dateInputValue = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  const faTime = (iso) => {
    try {
      const locale = (window.currentLang && window.currentLang() === "en") ? "en-US" : "fa-IR";
      return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
    } catch (e) {
      return iso || "";
    }
  };

  const ACTION_LABELS = {
    "auth.setup": "ساخت حساب مدیر",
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
  };

  const MODE_LABELS = { auto: "AUTO", pro: "PRO" };
  const STATUS = {
    pending: { label: "در انتظار اتصال", cls: "warn" },
    online: { label: "متصل", cls: "ok" },
    offline: { label: "خطا در اتصال", cls: "danger" },
    auth_failed: { label: "احراز هویت رد شد", cls: "danger" },
  };
  const DEFAULT_SNI = "www.microsoft.com";

  let state = { mode: "auto", servers: [], inbounds: [], users: [], logs: [], stats: {}, userSearch: "", lastUserInbound: "" };
  let editingInboundId = null;
  let editingUserId = null;
  let qrUser = null;
  let usersReq = 0;
  let toastTimer = null;
  let trafficSamples = [];
  let lastNet = null;
  let sysTimer = null;

  function toast(text, kind) {
    const el = $("toast");
    el.textContent = t(text);
    el.className = "toast show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = "toast"; }, 3200);
  }

  async function api(path, options) {
    const opts = options || {};
    const headers = { "X-Requested-With": "terminal" };
    if (opts.body) headers["Content-Type"] = "application/json";
    const res = await fetch(path, {
      method: opts.method || "GET",
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
    });
    let data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    if (res.status === 401) { window.location.href = "/login.html"; throw new Error("ابتدا وارد شو."); }
    if (!res.ok) throw new Error(data.message || "درخواست انجام نشد.");
    return data;
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }
  function badge(text, cls) {
    return make("span", "badge " + (cls || "neutral"), text);
  }
  function cell(text, cls, label) {
    const td = make("td", cls || "", text);
    if (label) td.dataset.label = label;
    return td;
  }

  function renderStats() {
    const stats = state.stats || {};
    if ($("statServers")) $("statServers").textContent = num(stats.servers || 0);
    if ($("statInbounds")) $("statInbounds").textContent = num(stats.inbounds || 0);
    if ($("statLogs")) $("statLogs").textContent = num(stats.logs || 0);
    if ($("statMode")) $("statMode").textContent = MODE_LABELS[state.mode] || "AUTO";
  }

  function renderMode() {
    document.querySelectorAll(".mode-btn").forEach(function (btn) {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderStats();
  }

  /* ---------- Inbounds ---------- */
  function resetProForm() {
    editingInboundId = null;
    const form = $("inboundForm");
    if (form) form.reset();
    if ($("inboundServer")) $("inboundServer").disabled = false;
    if ($("inboundTag")) $("inboundTag").value = "";
    if ($("inboundPort")) $("inboundPort").value = "443";
    if ($("inboundSni")) $("inboundSni").value = DEFAULT_SNI;
    if ($("inboundSubmit")) { $("inboundSubmit").textContent = t("افزودن"); $("inboundSubmit").disabled = false; }
    if ($("inboundCancel")) $("inboundCancel").hidden = true;
    if ($("inboundMessage")) $("inboundMessage").hidden = true;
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
  }

  function renderInbounds() {
    const list = $("inboundsList");
    if (!list) return;
    list.textContent = "";
    const inbounds = state.inbounds || [];
    const empty = $("inboundsEmpty");
    if (empty) empty.hidden = inbounds.length > 0;

    inbounds.forEach(function (inbound) {
      const card = make("article", "item-card inbound-card");

      const head = make("header", "item-head");
      const idBox = make("div", "item-id");
      idBox.appendChild(make("span", "dot " + (inbound.enabled ? "ok" : "warn")));
      const idText = make("div", "item-id-text");
      idText.appendChild(make("span", "item-title", inbound.tag));
      idText.lastChild.setAttribute("dir", "ltr");
      const sub = make("span", "item-sub", String(inbound.protocol || "").toUpperCase() + " · " + inbound.listenPort);
      sub.setAttribute("dir", "ltr");
      idText.appendChild(sub);
      idBox.appendChild(idText);
      head.appendChild(idBox);
      head.appendChild(badge(MODE_LABELS[inbound.modeOrigin] || inbound.modeOrigin, "neutral"));
      card.appendChild(head);

      const meta = make("div", "item-meta");
      const serverChip = make("span", "chip");
      serverChip.appendChild(make("span", "", "سرور"));
      const serverVal = make("span", "", (inbound.serverName || "—") + (inbound.serverHost ? " · " + inbound.serverHost : ""));
      serverVal.setAttribute("dir", "auto");
      serverChip.appendChild(serverVal);
      meta.appendChild(serverChip);
      const portChip = make("span", "chip");
      portChip.appendChild(make("span", "", "پورت"));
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
        foot.appendChild(make("span", "muted", "فقط در PRO"));
      }
      card.appendChild(foot);
      list.appendChild(card);
    });
  }

  function startEditInbound(inbound) {
    editingInboundId = inbound.id;
    if ($("inboundServer")) { $("inboundServer").value = inbound.serverId; $("inboundServer").disabled = true; }
    if ($("inboundTag")) $("inboundTag").value = inbound.tag;
    if ($("inboundPort")) $("inboundPort").value = String(inbound.listenPort);
    let sni = DEFAULT_SNI;
    try { sni = new URL(inbound.link).searchParams.get("sni") || DEFAULT_SNI; } catch (e) { sni = DEFAULT_SNI; }
    if ($("inboundSni")) $("inboundSni").value = sni;
    if ($("inboundSubmit")) $("inboundSubmit").textContent = t("ذخیره تغییرات");
    if ($("inboundCancel")) $("inboundCancel").hidden = false;
    if ($("inboundMessage")) $("inboundMessage").hidden = true;
    const tag = $("inboundTag");
    if (tag) tag.focus();
  }

  async function toggleInbound(inbound, btn) {
    btn.disabled = true;
    try {
      const data = await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "PUT", body: { enabled: !inbound.enabled } });
      toast(data.inbound && data.inbound.enabled ? "اتصال فعال شد." : "اتصال غیرفعال شد.", "ok");
      await load();
    } catch (e) { toast(e.message, "error"); btn.disabled = false; }
  }

  async function deleteInbound(inbound) {
    if (!window.confirm(t("اتصال «") + inbound.tag + t("» از پنل حذف شود؟"))) return;
    try {
      await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "DELETE" });
      if (editingInboundId === inbound.id) resetProForm();
      toast("اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.", "ok");
      await load();
    } catch (e) { toast(e.message, "error"); }
  }

  async function copyText(value, okMessage) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const area = document.createElement("textarea");
        area.value = value; area.setAttribute("readonly", "");
        area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select();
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
  function findUser(id) {
    return (state.users || []).find(function (u) { return u.id === id; }) || null;
  }

  function daysLeft(iso) {
    if (!iso) return null;
    return Math.ceil((Date.parse(iso) - Date.now()) / 86400000);
  }

  function userStatus(user) {
    const expired = Boolean(user.expired) || (user.expiresAt ? Date.parse(user.expiresAt) <= Date.now() : false);
    const overQuota = user.quotaBytes !== null && user.quotaBytes !== undefined && Number(user.usedBytes) >= Number(user.quotaBytes);
    const enabled = Boolean(user.enabled);
    const days = daysLeft(user.expiresAt);
    const percent = user.quotaBytes ? Math.min(100, (Number(user.usedBytes) / Number(user.quotaBytes)) * 100) : 0;
    let level = "ok";
    if (!enabled || expired || overQuota) level = "danger";
    else if ((days !== null && days <= 3) || (user.quotaBytes !== null && percent >= 85)) level = "warn";
    return { expired, overQuota, enabled, days, percent, level, active: enabled && !expired && !overQuota };
  }

  function openModal(id) {
    const el = $(id);
    if (el) el.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.hidden = true;
    if (!document.querySelector(".modal-backdrop:not([hidden])")) document.body.classList.remove("modal-open");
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
      valueWrap.appendChild(make("span", "mono", fmtGb(user.usedBytes) + " / " + fmtGb(user.quotaBytes) + " GB"));
    } else {
      valueWrap.appendChild(make("span", "mono", fmtGb(user.usedBytes) + " GB"));
      valueWrap.appendChild(make("span", "user-volume-extra", " · " + L("نامحدود", "Unlimited")));
    }
    volumeRow.appendChild(valueWrap);
    volume.appendChild(volumeRow);
    const progress = make("div", "progress");
    const bar = make("div", "progress-bar" + (st.overQuota ? " danger" : user.quotaBytes !== null && st.percent >= 85 ? " warn" : ""));
    bar.style.width = (user.quotaBytes ? st.percent : 0) + "%";
    progress.appendChild(bar);
    volume.appendChild(progress);
    card.appendChild(volume);

    const foot = make("footer", "user-foot");
    const expiry = make("div", "user-expiry" + (st.level !== "ok" ? " " + st.level : ""));
    const clock = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    clock.setAttribute("class", "ic ic-sm");
    clock.setAttribute("viewBox", "0 0 24 24");
    clock.setAttribute("aria-hidden", "true");
    clock.innerHTML = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>';
    expiry.appendChild(clock);
    let expiryText;
    if (st.expired) expiryText = t("منقضی شده");
    else if (!user.enabled && (user.disabledReason === "quota" || st.overQuota)) expiryText = t("اتمام حجم");
    else if (!user.enabled && user.disabledReason === "manual") expiryText = t("غیرفعال");
    else if (!user.enabled) expiryText = t("غیرفعال");
    else if (!user.expiresAt) expiryText = t("بدون انقضا");
    else if (st.days !== null && st.days <= 1) expiryText = t("کمتر از ۱ روز مانده");
    else expiryText = num(st.days) + " " + L("روز مانده", "days left");
    expiry.appendChild(make("span", "", expiryText));
    foot.appendChild(expiry);

    const actions = make("div", "user-actions");
    const qrBtn = make("button", "btn btn-ghost btn-sm", "QR");
    qrBtn.type = "button";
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
    const users = state.users || [];
    const searching = Boolean((state.userSearch || "").trim());
    const empty = $("usersEmpty");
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
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const data = await api("/api/users" + (params.toString() ? "?" + params.toString() : ""));
      if (seq !== usersReq) return;
      state.users = data.users || [];
      renderUsers();
    } catch (e) {
      if (seq === usersReq) toast(e.message, "error");
    }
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

  function openUserModal(user) {
    editingUserId = user ? user.id : null;
    if ($("userFormTitle")) $("userFormTitle").textContent = t(user ? "ویرایش کاربر" : "ساخت کاربر جدید");
    if ($("userSubmit")) $("userSubmit").textContent = t(user ? "ذخیره تغییرات" : "ایجاد کاربر");
    if ($("userName")) $("userName").value = user ? user.name : "";
    if ($("userQuota")) $("userQuota").value = user && user.quotaBytes !== null && user.quotaBytes !== undefined
      ? String(Math.round((user.quotaBytes / GB) * 100) / 100)
      : "";
    if ($("userExpiry")) $("userExpiry").value = user ? dateInputValue(user.expiresAt) : "";
    if ($("userMessage")) $("userMessage").hidden = true;
    populateUserInboundSelect(user ? user.inboundId : "");
    openModal("userModal");
    const nameInput = $("userName");
    if (nameInput) setTimeout(function () { nameInput.focus(); }, 30);
  }

  function closeUserModal() {
    editingUserId = null;
    closeModal("userModal");
  }

  function openQrModal(user) {
    if (!user || !user.subscriptionUrl) return;
    qrUser = user;
    if ($("qrModalUser")) $("qrModalUser").textContent = user.name;
    if ($("qrModalUrl")) $("qrModalUrl").textContent = user.subscriptionUrl;
    const box = $("qrBox");
    if (box) {
      try {
        box.innerHTML = window.makeQrSvg ? window.makeQrSvg(user.subscriptionUrl) : "";
      } catch (e) {
        box.textContent = "";
      }
    }
    openModal("qrModal");
  }

  async function toggleUser(user, btn) {
    btn.disabled = true;
    try {
      const data = await api("/api/users/" + encodeURIComponent(user.id), { method: "PUT", body: { enabled: !user.enabled } });
      toast(data.user && data.user.enabled ? "کاربر فعال شد." : "کاربر غیرفعال شد.", "ok");
      await loadUsers();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
    }
  }

  async function resetUser(user, btn) {
    if (!window.confirm(t("ریست ترافیک «") + user.name + t("» انجام شود؟"))) return;
    btn.disabled = true;
    try {
      const data = await api("/api/users/" + encodeURIComponent(user.id) + "/reset-traffic", { method: "POST", body: {} });
      let message = t("ترافیک ریست شد.");
      if (!data.statsReset) message += " " + t("شمارنده هسته در اولین اتصال صفر می‌شود.");
      toast(message, "ok");
      await loadUsers();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(t("کاربر «") + user.name + t("» حذف شود؟"))) return;
    try {
      await api("/api/users/" + encodeURIComponent(user.id), { method: "DELETE" });
      toast("کاربر حذف شد.", "ok");
      await loadUsers();
    } catch (e) { toast(e.message, "error"); }
  }

  /* ---------- Servers ---------- */
  function renderServers() {
    const lists = [$("serverCards"), $("serversList")];
    const servers = state.servers || [];
    if ($("serversEmpty")) $("serversEmpty").hidden = servers.length > 0;
    if ($("serversEmpty2")) $("serversEmpty2").hidden = servers.length > 0;

    lists.forEach(function (list, index) {
      if (!list) return;
      list.textContent = "";
      const full = index === 1;
      servers.forEach(function (server) { list.appendChild(buildServerCard(server, full)); });
    });
  }

  function buildServerCard(server, full) {
    const info = STATUS[server.status] || { label: server.status, cls: "warn" };
    const card = make("article", "item-card server-card");

    const head = make("header", "item-head");
    const idBox = make("div", "item-id");
    idBox.appendChild(make("span", "dot " + info.cls));
    const idText = make("div", "item-id-text");
    idText.appendChild(make("span", "item-title", server.name));
    const host = make("span", "item-sub", server.host + ":" + server.sshPort);
    host.setAttribute("dir", "ltr");
    idText.appendChild(host);
    idBox.appendChild(idText);
    head.appendChild(idBox);
    head.appendChild(badge(info.label, info.cls));
    card.appendChild(head);

    const meta = make("div", "item-meta");
    const userChip = make("span", "chip");
    userChip.appendChild(make("span", "", "کاربر SSH"));
    const userVal = make("span", "mono", server.sshUser || "—");
    userVal.setAttribute("dir", "ltr");
    userChip.appendChild(userVal);
    meta.appendChild(userChip);

    const authChip = make("span", "chip");
    authChip.appendChild(make("span", "", "روش ورود"));
    authChip.appendChild(make("span", "", server.authType === "key" ? "کلید خصوصی" : "رمز عبور"));
    meta.appendChild(authChip);

    const testChip = make("span", "chip");
    if (server.lastCheckedAt) {
      testChip.appendChild(make("span", "", "آخرین تست"));
      const when = make("span", "time-cell", faTime(server.lastCheckedAt));
      testChip.appendChild(when);
    } else {
      testChip.appendChild(make("span", "", "تست نشده"));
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

  async function autoSetup(server, btn) {
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = t("در حال راه‌اندازی…");
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/auto-setup", { method: "POST", body: {} });
      if (data.ok) toast("Xray نصب شد و اتصال AUTO ساخته شد.", "ok");
      else toast((data.error && data.error.message) || t("راه‌اندازی AUTO انجام نشد."), "error");
      await load();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  async function testServer(server, btn) {
    if (btn) { btn.disabled = true; var oldText = btn.textContent; btn.textContent = t("در حال تست…"); }
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/test", { method: "POST", body: {} });
      if (data.ok) toast(t("اتصال برقرار شد (") + num(data.latencyMs) + t(" میلی‌ثانیه)."), "ok");
      else toast((data.error && data.error.message) || t("تست اتصال انجام نشد."), "error");
      await load();
    } catch (e) {
      toast(e.message, "error");
      if (btn) { btn.disabled = false; btn.textContent = oldText; }
    }
  }

  async function testAll() {
    const servers = state.servers || [];
    if (!servers.length) { toast("سروری برای تست نیست.", "error"); return; }
    toast(t("در حال تست ") + num(servers.length) + t(" سرور…"), "ok");
    for (const s of servers) {
      try { await api("/api/servers/" + encodeURIComponent(s.id) + "/test", { method: "POST", body: {} }); }
      catch (e) { /* continue */ }
    }
    await load();
    toast("تست همه انجام شد.", "ok");
  }

  /* ---------- Logs ---------- */
  function renderLogs() {
    renderLogTable($("logsBody"), false);
    renderLogTable($("auditBody"), true);
  }

  function renderLogTable(body, withIp) {
    if (!body) return;
    body.textContent = "";
    const logs = state.logs || [];
    logs.forEach(function (log) {
      const tr = document.createElement("tr");
      tr.appendChild(cell(faTime(log.createdAt), "time-cell muted", "زمان"));
      const actor = cell(log.actor || "system", "mono", "کاربر");
      actor.setAttribute("dir", "ltr");
      tr.appendChild(actor);
      const actionTd = document.createElement("td");
      actionTd.dataset.label = "عملیات";
      const failed = /failed/i.test(log.action || "");
      actionTd.appendChild(badge(ACTION_LABELS[log.action] || log.action, failed ? "danger" : "ok"));
      tr.appendChild(actionTd);
      const target = log.targetType ? log.targetType + (log.targetId ? " · " + String(log.targetId).slice(0, 8) : "") : "—";
      const targetCell = cell(target, "mono muted", "هدف");
      targetCell.setAttribute("dir", "ltr");
      tr.appendChild(targetCell);
      if (withIp) tr.appendChild(cell(log.ip || "—", "mono muted", "IP"));
      body.appendChild(tr);
    });
  }

  async function load() {
    const data = await api("/api/dashboard");
    state = data;
    if (editingInboundId && !(state.inbounds || []).some(function (inbound) { return inbound.id === editingInboundId; })) resetProForm();
    renderMode();
    renderProServers();
    renderServers();
    renderInbounds();
    renderLogs();
    await loadUsers();
  }

  async function loadMe() {
    try {
      const data = await api("/api/auth/me");
      if (data.user && $("userChip")) $("userChip").textContent = data.user.username;
    } catch (e) { /* redirect handled */ }
  }

  /* ---------- System metrics & gauges ---------- */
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

  async function loadSystem() {
    try {
      const data = await api("/api/system");
      setGauge("gaugeCpuBar", "gaugeCpuVal", data.cpu && data.cpu.loadPercent);
      setGauge("gaugeRamBar", "gaugeRamVal", data.memory && data.memory.percent);
      setGauge("gaugeDiskBar", "gaugeDiskVal", data.disk && data.disk.percent);
      if ($("sysUptime")) {
        const u = Number(data.uptimeSec) || 0;
        const h = Math.floor(u / 3600);
        const m = Math.floor((u % 3600) / 60);
        $("sysUptime").textContent = h + "h " + m + "m";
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
    } catch (e) { /* ignore */ }
  }

  function drawTrafficChart() {
    const canvas = $("trafficChart");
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
    const rxColor = styles.getPropertyValue("--chart-rx").trim() || "#4EDEA3";
    const txColor = styles.getPropertyValue("--chart-tx").trim() || "#B45309";
    const muted = styles.getPropertyValue("--on-surface-variant").trim() || "#BBCABF";
    if (trafficSamples.length < 2) return;
    const maxVal = Math.max(1, ...trafficSamples.map(function (s) { return Math.max(s.rx, s.tx); }));
    const n = trafficSamples.length;
    function plot(key, color) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      trafficSamples.forEach(function (s, i) {
        const x = (i / (n - 1)) * w;
        const y = h - (s[key] / maxVal) * (h - 12) - 6;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    plot("rx", rxColor);
    plot("tx", txColor);
    ctx.font = "11px 'Space Mono', monospace";
    ctx.fillStyle = muted;
    ctx.fillText("RX", 8, 14);
    ctx.fillStyle = rxColor;
    ctx.fillRect(30, 6, 10, 3);
    ctx.fillStyle = muted;
    ctx.fillText("TX", 48, 14);
    ctx.fillStyle = txColor;
    ctx.fillRect(70, 6, 10, 3);
  }

  /* ---------- Drawer & pages ---------- */
  function openDrawer() {
    const sidebar = $("sidebar");
    const backdrop = $("drawerBackdrop");
    if (sidebar) sidebar.classList.add("open");
    if (backdrop) backdrop.hidden = false;
  }
  function closeDrawer() {
    const sidebar = $("sidebar");
    const backdrop = $("drawerBackdrop");
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.hidden = true;
  }
  if ($("menuBtn")) $("menuBtn").addEventListener("click", openDrawer);
  if ($("menuCloseBtn")) $("menuCloseBtn").addEventListener("click", closeDrawer);
  if ($("drawerBackdrop")) $("drawerBackdrop").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    closeDrawer();
    if ($("qrModal") && !$("qrModal").hidden) closeModal("qrModal");
    if ($("userModal") && !$("userModal").hidden) closeUserModal();
  });

  function showPage(page) {
    document.querySelectorAll(".page").forEach(function (p) {
      p.hidden = p.id !== "page-" + page;
    });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.page === page);
    });
    closeDrawer();
    if (page === "dashboard") { loadSystem(); drawTrafficChart(); }
    if (page === "users") loadUsers();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll(".nav-item").forEach(function (btn) {
    btn.addEventListener("click", function () { showPage(btn.dataset.page); });
  });
  document.addEventListener("click", function (e) {
    const link = e.target.closest("[data-goto]");
    if (link) { e.preventDefault(); showPage(link.dataset.goto); }
  });

  /* ---------- Mode buttons ---------- */
  document.querySelectorAll(".mode-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const next = btn.dataset.mode;
      if (next === state.mode) return;
      try {
        const data = await api("/api/settings/mode", { method: "POST", body: { mode: next } });
        state.mode = data.mode;
        renderMode();
        toast(t("حالت کاری به ") + MODE_LABELS[state.mode] + t(" تغییر کرد."), "ok");
        await load();
      } catch (e) { toast(e.message, "error"); }
    });
  });

  /* ---------- Server form ---------- */
  const serverAuth = $("serverAuth");
  if (serverAuth) {
    serverAuth.addEventListener("change", function () {
      const isKey = this.value === "key";
      if ($("secretLabel")) $("secretLabel").textContent = t(isKey ? "کلید خصوصی SSH" : "رمز SSH");
      if ($("serverSecret")) { $("serverSecret").rows = isKey ? 6 : 3; $("serverSecret").placeholder = isKey ? "-----BEGIN OPENSSH PRIVATE KEY-----" : ""; }
    });
  }

  const serverForm = $("serverForm");
  if (serverForm) {
    serverForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("serverMessage");
      if (msg) msg.hidden = true;
      const payload = {
        name: $("serverName").value.trim(),
        host: $("serverHost").value.trim(),
        sshPort: Number($("serverPort").value),
        sshUser: $("serverUser").value.trim(),
        authType: $("serverAuth").value,
        secret: $("serverSecret").value,
      };
      if (!payload.name || !payload.host || !payload.sshUser || !payload.secret.trim()) {
        if (msg) { msg.textContent = t("همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      const btn = $("addServerBtn");
      if (btn) btn.disabled = true;
      try {
        await api("/api/servers", { method: "POST", body: payload });
        this.reset();
        if ($("serverPort")) $("serverPort").value = "22";
        if ($("serverUser")) $("serverUser").value = "root";
        if ($("serverAuth")) { $("serverAuth").value = "password"; $("serverAuth").dispatchEvent(new Event("change")); }
        toast("سرور ثبت شد و اطلاعات محرمانه رمزنگاری شد.", "ok");
        await load();
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
      } finally { if (btn) btn.disabled = false; }
    });
  }

  /* ---------- Inbound form ---------- */
  const inboundForm = $("inboundForm");
  if (inboundForm) {
    inboundForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("inboundMessage");
      if (msg) msg.hidden = true;
      const serverId = $("inboundServer").value;
      const payload = { tag: $("inboundTag").value.trim(), port: Number($("inboundPort").value), sni: $("inboundSni").value.trim() };
      if (!editingInboundId && !serverId) {
        if (msg) { msg.textContent = t("اول یک سرور ثبت و انتخاب کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      if (!payload.tag || !payload.port) {
        if (msg) { msg.textContent = t("برچسب و پورت را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      const btn = $("inboundSubmit");
      if (btn) btn.disabled = true;
      try {
        if (editingInboundId) {
          await api("/api/inbounds/" + encodeURIComponent(editingInboundId), { method: "PUT", body: payload });
          toast("اتصال ویرایش شد. برای اعمال، کانفیگ را روی سرور اعمال کن.", "ok");
        } else {
          await api("/api/inbounds", { method: "POST", body: { serverId: serverId, tag: payload.tag, port: payload.port, sni: payload.sni } });
          toast("اتصال ساخته شد. حالا کانفیگ را روی سرور اعمال کن.", "ok");
        }
        resetProForm();
        await load();
        if (serverId && (state.servers || []).some(function (server) { return server.id === serverId; })) {
          if ($("inboundServer")) $("inboundServer").value = serverId;
        }
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
        if (btn) btn.disabled = false;
      }
    });
  }

  const inboundCancel = $("inboundCancel");
  if (inboundCancel) inboundCancel.addEventListener("click", function () { resetProForm(); renderProServers(); });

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
        const data = await api("/api/servers/" + encodeURIComponent(serverId) + "/apply", { method: "POST", body: {} });
        if (data.ok) toast(t("کانفیگ روی سرور اعمال شد (") + num(data.inboundCount) + t(" اتصال)."), "ok");
        else toast((data.error && data.error.message) || t("اعمال کانفیگ انجام نشد."), "error");
        await load();
      } catch (e) { toast(e.message, "error"); }
      finally { btn.textContent = oldText; btn.disabled = state.mode !== "pro" || !(state.servers || []).length; }
    });
  }

  const refreshBtn = $("refreshBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", async function () {
    try { await load(); await loadSystem(); toast("به‌روزرسانی شد.", "ok"); } catch (e) { toast(e.message, "error"); }
  });

  const refreshLogsBtn = $("refreshLogsBtn");
  if (refreshLogsBtn) refreshLogsBtn.addEventListener("click", async function () {
    try { await load(); toast("به‌روزرسانی شد.", "ok"); } catch (e) { toast(e.message, "error"); }
  });

  const logoutBtn = $("logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", async function () {
    try { await api("/api/auth/logout", { method: "POST", body: {} }); } catch (e) { /* ignore */ }
    window.location.href = "/login.html";
  });

  const qaAddServer = $("qaAddServer");
  if (qaAddServer) qaAddServer.addEventListener("click", function () { showPage("servers"); });
  const qaAddInbound = $("qaAddInbound");
  if (qaAddInbound) qaAddInbound.addEventListener("click", function () { showPage("inbounds"); });
  const qaTestAll = $("qaTestAll");
  if (qaTestAll) qaTestAll.addEventListener("click", testAll);

  /* ---------- Settings forms ---------- */
  const usernameForm = $("usernameForm");
  if (usernameForm) {
    usernameForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("usernameMessage");
      if (msg) msg.hidden = true;
      const currentPassword = $("usernameCurrentPass").value;
      const newUsername = $("newUsername").value.trim();
      if (!currentPassword || !newUsername) {
        if (msg) { msg.textContent = t("همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      try {
        const data = await api("/api/settings/username", { method: "POST", body: { currentPassword: currentPassword, newUsername: newUsername } });
        if (data.user && $("userChip")) $("userChip").textContent = data.user.username;
        this.reset();
        if (msg) { msg.textContent = t("نام کاربری تغییر کرد."); msg.className = "message ok"; msg.hidden = false; }
        toast("نام کاربری تغییر کرد.", "ok");
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
      }
    });
  }

  const passwordForm = $("passwordForm");
  if (passwordForm) {
    passwordForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("passwordMessage");
      if (msg) msg.hidden = true;
      const currentPassword = $("passwordCurrentPass").value;
      const newPassword = $("newPassword").value;
      const confirmPassword = $("confirmPassword").value;
      if (!currentPassword || !newPassword) {
        if (msg) { msg.textContent = t("همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      if (newPassword !== confirmPassword) {
        if (msg) { msg.textContent = t("رمز عبور جدید و تکرار آن یکسان نیست."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      try {
        await api("/api/settings/password", { method: "POST", body: { currentPassword: currentPassword, newPassword: newPassword } });
        this.reset();
        if (msg) { msg.textContent = t("رمز عبور تغییر کرد."); msg.className = "message ok"; msg.hidden = false; }
        toast("رمز عبور تغییر کرد.", "ok");
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
      }
    });
  }

  /* ---------- User modal / search / QR ---------- */
  const addUserBtn = $("addUserBtn");
  if (addUserBtn) addUserBtn.addEventListener("click", function () { openUserModal(null); });
  const userCloseBtn = $("userCloseBtn");
  if (userCloseBtn) userCloseBtn.addEventListener("click", closeUserModal);
  const userCancel = $("userCancel");
  if (userCancel) userCancel.addEventListener("click", closeUserModal);
  const userModal = $("userModal");
  if (userModal) userModal.addEventListener("click", function (e) { if (e.target === userModal) closeUserModal(); });

  const qrModal = $("qrModal");
  if (qrModal) qrModal.addEventListener("click", function (e) { if (e.target === qrModal) closeModal("qrModal"); });
  const qrCloseBtn = $("qrCloseBtn");
  if (qrCloseBtn) qrCloseBtn.addEventListener("click", function () { closeModal("qrModal"); });
  const qrCopySub = $("qrCopySub");
  if (qrCopySub) qrCopySub.addEventListener("click", function () {
    if (qrUser && qrUser.subscriptionUrl) copyText(qrUser.subscriptionUrl, "لینک اشتراک کپی شد. آن را محرمانه نگه دار.");
  });
  const qrCopyLink = $("qrCopyLink");
  if (qrCopyLink) qrCopyLink.addEventListener("click", function () {
    if (qrUser && qrUser.link) copyText(qrUser.link, "لینک اتصال کپی شد. آن را محرمانه نگه دار.");
  });

  const userSearch = $("userSearch");
  let searchTimer = null;
  if (userSearch) {
    userSearch.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadUsers, 250);
    });
  }

  const userForm = $("userForm");
  if (userForm) {
    userForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("userMessage");
      if (msg) msg.hidden = true;
      const inboundId = $("userInbound").value;
      const name = $("userName").value.trim();
      const quotaRaw = $("userQuota").value.trim();
      const expiryRaw = $("userExpiry").value;
      function showError(text) {
        if (msg) { msg.textContent = t(text); msg.className = "message error"; msg.hidden = false; }
      }
      if (!editingUserId && !inboundId) return showError("اول یک اینباند انتخاب کن.");
      if (!name) return showError("نام کاربر را وارد کن.");
      let quotaBytes = null;
      if (quotaRaw !== "") {
        const gb = Number(quotaRaw);
        if (!Number.isFinite(gb) || gb <= 0) return showError("حجم باید عدد مثبت باشد.");
        quotaBytes = Math.round(gb * GB);
      }
      let expiresAt = null;
      if (expiryRaw) {
        const date = new Date(expiryRaw + "T23:59:59");
        if (isNaN(date.getTime())) return showError("تاریخ انقضا درست نیست.");
        expiresAt = date.toISOString();
      }
      const btn = $("userSubmit");
      if (btn) btn.disabled = true;
      try {
        if (editingUserId) {
          await api("/api/users/" + encodeURIComponent(editingUserId), { method: "PUT", body: { name: name, quotaBytes: quotaBytes, expiresAt: expiresAt } });
          toast("کاربر ویرایش شد.", "ok");
        } else {
          await api("/api/users", { method: "POST", body: { inboundId: inboundId, name: name, quotaBytes: quotaBytes, expiresAt: expiresAt } });
          state.lastUserInbound = inboundId;
          toast("کاربر ساخته شد.", "ok");
        }
        closeUserModal();
        await loadUsers();
      } catch (e) {
        showError(e.message);
        if (btn) btn.disabled = false;
      }
    });
  }

  /* ---------- Init ---------- */
  window.addEventListener("terminal:theme", function () { drawTrafficChart(); });
  window.addEventListener("terminal:lang", function () {
    renderMode();
    renderProServers();
    renderServers();
    renderInbounds();
    renderLogs();
    renderUsers();
    drawTrafficChart();
  });
  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawTrafficChart, 120);
  });

  loadMe();
  load().then(function () {
    loadSystem();
  }).catch(function (e) { toast(e.message, "error"); });
  if (sysTimer) clearInterval(sysTimer);
  sysTimer = setInterval(loadSystem, 3000);
})();
