(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const num = (n) => new Intl.NumberFormat((window.currentLang && window.currentLang() === "en") ? "en-US" : "fa-IR").format(Number(n) || 0);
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

  let state = { mode: "auto", servers: [], inbounds: [], logs: [], stats: {} };
  let editingInboundId = null;
  let toastTimer = null;
  let trafficSamples = [];
  let lastNet = null;
  let sysTimer = null;

  function toast(text, kind) {
    const el = $("toast");
    el.textContent = (window.t ? window.t(text) : text);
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

  function cell(text, cls, label) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    if (label) td.dataset.label = label;
    td.textContent = text;
    return td;
  }
  function badge(text, cls) {
    const span = document.createElement("span");
    span.className = "badge " + cls;
    span.textContent = text;
    return span;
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

  function resetProForm() {
    editingInboundId = null;
    const form = $("inboundForm");
    if (form) form.reset();
    if ($("inboundServer")) $("inboundServer").disabled = false;
    if ($("inboundTag")) $("inboundTag").value = "";
    if ($("inboundPort")) $("inboundPort").value = "";
    if ($("inboundSni")) $("inboundSni").value = DEFAULT_SNI;
    if ($("inboundSubmit")) { $("inboundSubmit").textContent = (window.t ? window.t("افزودن اتصال") : "افزودن اتصال"); $("inboundSubmit").disabled = false; }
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
      option.textContent = "هنوز سروری ثبت نشده است";
      select.appendChild(option);
    }
    if (servers.some(function (server) { return server.id === previous; })) select.value = previous;
    select.disabled = Boolean(editingInboundId) || servers.length === 0;
    if ($("inboundSubmit")) $("inboundSubmit").disabled = servers.length === 0;
    if ($("applyBtn")) $("applyBtn").disabled = state.mode !== "pro" || servers.length === 0;
  }

  function renderServers() {
    const body = $("serversBody");
    if (body) {
      body.textContent = "";
      const servers = state.servers || [];
      const empty = $("serversEmpty2");
      if (empty) empty.hidden = servers.length > 0;
      servers.forEach(function (server) { buildServerRow(body, server); });
    }
    // dashboard cards
    const cards = $("serverCards");
    if (cards) {
      cards.textContent = "";
      const servers = state.servers || [];
      const empty = $("serversEmpty");
      if (empty) empty.hidden = servers.length > 0;
      servers.forEach(function (server) { buildServerCard(cards, server); });
    }
  }

  function buildServerRow(body, server) {
    const tr = document.createElement("tr");
    tr.appendChild(cell(server.name, "strong", "نام"));
    tr.appendChild(cell(server.host + ":" + num(server.sshPort), "mono", "آدرس"));
    tr.appendChild(cell(server.sshUser, "mono", "کاربر SSH"));
    const authTd = document.createElement("td");
    authTd.dataset.label = "روش ورود";
    authTd.appendChild(badge(server.authType === "key" ? "کلید خصوصی" : "رمز عبور", "neutral"));
    tr.appendChild(authTd);
    const statusTd = document.createElement("td");
    statusTd.dataset.label = "وضعیت";
    const info = STATUS[server.status] || { label: server.status, cls: "warn" };
    const statusBadge = badge(info.label, info.cls);
    if (server.lastCheckedAt) statusBadge.title = "آخرین تست: " + faTime(server.lastCheckedAt);
    statusTd.appendChild(statusBadge);
    tr.appendChild(statusTd);
    const actionTd = document.createElement("td");
    actionTd.dataset.label = "عملیات";
    const group = document.createElement("div");
    group.className = "action-group";
    const testBtn = document.createElement("button");
    testBtn.type = "button";
    testBtn.className = "btn btn-ghost btn-sm";
    testBtn.textContent = "تست اتصال";
    testBtn.addEventListener("click", function () { testServer(server, testBtn); });
    group.appendChild(testBtn);
    const hasAuto = (state.inbounds || []).some(function (inbound) { return inbound.serverId === server.id && inbound.modeOrigin === "auto"; });
    const autoBtn = document.createElement("button");
    autoBtn.type = "button";
    autoBtn.className = "btn btn-primary btn-sm";
    autoBtn.textContent = hasAuto ? "AUTO فعال" : "راه‌اندازی AUTO";
    autoBtn.disabled = hasAuto;
    if (!hasAuto) autoBtn.addEventListener("click", function () { autoSetup(server, autoBtn); });
    group.appendChild(autoBtn);
    actionTd.appendChild(group);
    tr.appendChild(actionTd);
    body.appendChild(tr);
  }

  function buildServerCard(container, server) {
    const card = document.createElement("div");
    card.className = "server-card";
    const info = STATUS[server.status] || { label: server.status, cls: "warn" };
    card.innerHTML = "";
    const head = document.createElement("div");
    head.className = "server-card-head";
    const name = document.createElement("span");
    name.className = "server-card-name";
    name.textContent = server.name;
    const b = badge(info.label, info.cls);
    head.appendChild(name);
    head.appendChild(b);
    card.appendChild(head);
    const host = document.createElement("div");
    host.className = "server-card-host mono";
    host.textContent = server.host + ":" + num(server.sshPort);
    card.appendChild(host);
    const meta = document.createElement("div");
    meta.className = "server-card-meta";
    const t = (window.t ? window.t : function (s) { return s; });
    meta.innerHTML = "<span>" + t("کاربر") + "</span>: " + (server.sshUser || "—") +
      (server.lastCheckedAt ? " <span>" + t("آخرین تست") + "</span>: " + faTime(server.lastCheckedAt) : " <span>" + t("تست نشده") + "</span>");
    card.appendChild(meta);
    const actions = document.createElement("div");
    actions.className = "server-card-actions";
    const testBtn = document.createElement("button");
    testBtn.type = "button";
    testBtn.className = "btn btn-ghost btn-sm";
    testBtn.textContent = (window.t ? window.t("تست") : "تست");
    testBtn.addEventListener("click", function () { testServer(server, testBtn); });
    actions.appendChild(testBtn);
    card.appendChild(actions);
    container.appendChild(card);
  }

  async function autoSetup(server, btn) {
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = "در حال راه‌اندازی…";
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/auto-setup", { method: "POST", body: {} });
      if (data.ok) toast("Xray نصب شد و اتصال AUTO ساخته شد.", "ok");
      else toast((data.error && data.error.message) || "راه‌اندازی AUTO انجام نشد.", "error");
      await load();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  function renderInbounds() {
    const body = $("inboundsBody");
    if (!body) return;
    body.textContent = "";
    const inbounds = state.inbounds || [];
    const empty = $("inboundsEmpty");
    if (empty) empty.hidden = inbounds.length > 0;
    inbounds.forEach(function (inbound) {
      const tr = document.createElement("tr");
      tr.appendChild(cell((inbound.serverName || "—") + " · " + (inbound.serverHost || ""), "strong", "سرور"));
      tr.appendChild(cell(inbound.tag, "mono", "برچسب"));
      tr.appendChild(cell(String(inbound.protocol || "").toUpperCase(), "mono", "پروتکل"));
      tr.appendChild(cell(num(inbound.listenPort), "mono", "پورت"));
      const modeTd = document.createElement("td");
      modeTd.dataset.label = "حالت";
      modeTd.appendChild(badge(MODE_LABELS[inbound.modeOrigin] || inbound.modeOrigin, "neutral"));
      tr.appendChild(modeTd);
      const statusTd = document.createElement("td");
      statusTd.dataset.label = "وضعیت";
      statusTd.appendChild(badge(inbound.enabled ? "فعال" : "غیرفعال", inbound.enabled ? "ok" : "warn"));
      tr.appendChild(statusTd);
      const linkTd = document.createElement("td");
      linkTd.className = "link-cell";
      linkTd.dataset.label = "لینک اتصال";
      if (inbound.link) {
        const linkText = document.createElement("span");
        linkText.className = "link-text mono";
        linkText.textContent = inbound.link;
        linkText.title = inbound.link;
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "btn btn-ghost btn-sm";
        copyBtn.textContent = "کپی لینک";
        copyBtn.addEventListener("click", function () { copyLink(inbound.link); });
        linkTd.appendChild(linkText);
        linkTd.appendChild(copyBtn);
      } else {
        linkTd.textContent = "—";
      }
      tr.appendChild(linkTd);
      const actionTd = document.createElement("td");
      actionTd.dataset.label = "عملیات";
      if (inbound.modeOrigin === "pro" && state.mode === "pro") {
        const group = document.createElement("div");
        group.className = "action-group";
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn btn-ghost btn-sm";
        toggleBtn.textContent = inbound.enabled ? "غیرفعال کن" : "فعال کن";
        toggleBtn.addEventListener("click", function () { toggleInbound(inbound, toggleBtn); });
        group.appendChild(toggleBtn);
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-ghost btn-sm";
        editBtn.textContent = "ویرایش";
        editBtn.addEventListener("click", function () { startEditInbound(inbound); });
        group.appendChild(editBtn);
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-danger btn-sm";
        deleteBtn.textContent = "حذف";
        deleteBtn.addEventListener("click", function () { deleteInbound(inbound); });
        group.appendChild(deleteBtn);
        actionTd.appendChild(group);
      } else if (inbound.modeOrigin === "auto") {
        actionTd.appendChild(cell("قفل AUTO", "muted"));
      } else {
        actionTd.appendChild(cell("فقط در PRO", "muted"));
      }
      tr.appendChild(actionTd);
      body.appendChild(tr);
    });
  }

  function startEditInbound(inbound) {
    editingInboundId = inbound.id;
    if ($("inboundServer")) $("inboundServer").value = inbound.serverId;
    if ($("inboundServer")) $("inboundServer").disabled = true;
    if ($("inboundTag")) $("inboundTag").value = inbound.tag;
    if ($("inboundPort")) $("inboundPort").value = String(inbound.listenPort);
    let sni = DEFAULT_SNI;
    try { sni = new URL(inbound.link).searchParams.get("sni") || DEFAULT_SNI; } catch (e) { sni = DEFAULT_SNI; }
    if ($("inboundSni")) $("inboundSni").value = sni;
    if ($("inboundSubmit")) $("inboundSubmit").textContent = (window.t ? window.t("ذخیره تغییرات") : "ذخیره تغییرات");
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
    if (!window.confirm("اتصال «" + inbound.tag + "» از پنل حذف شود؟")) return;
    try {
      await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "DELETE" });
      if (editingInboundId === inbound.id) resetProForm();
      toast("اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.", "ok");
      await load();
    } catch (e) { toast(e.message, "error"); }
  }

  async function copyLink(link) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(link);
      else {
        const area = document.createElement("textarea");
        area.value = link; area.setAttribute("readonly", "");
        area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (!ok) throw new Error("copy failed");
      }
      toast("لینک اتصال کپی شد. آن را محرمانه نگه دار.", "ok");
    } catch (e) { toast("کپی لینک ممکن نشد. لینک را دستی انتخاب و کپی کن.", "error"); }
  }

  async function testServer(server, btn) {
    if (btn) { btn.disabled = true; var oldText = btn.textContent; btn.textContent = "در حال تست…"; }
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/test", { method: "POST", body: {} });
      if (data.ok) toast("اتصال برقرار شد (" + num(data.latencyMs) + " میلی‌ثانیه).", "ok");
      else toast((data.error && data.error.message) || "تست اتصال انجام نشد.", "error");
      await load();
    } catch (e) {
      toast(e.message, "error");
      if (btn) { btn.disabled = false; btn.textContent = oldText; }
    }
  }

  async function testAll() {
    const servers = state.servers || [];
    if (!servers.length) { toast("سروری برای تست نیست.", "error"); return; }
    toast((window.t ? window.t("در حال تست ") : "در حال تست ") + servers.length + (window.t ? window.t(" سرور…") : " سرور…"), "ok");
    for (const s of servers) {
      try { await api("/api/servers/" + encodeURIComponent(s.id) + "/test", { method: "POST", body: {} }); }
      catch (e) { /* continue */ }
    }
    await load();
    toast("تست همه انجام شد.", "ok");
  }

  function renderLogs() {
    const body = $("logsBody");
    if (!body) return;
    body.textContent = "";
    const logs = state.logs || [];
    logs.forEach(function (log) {
      const tr = document.createElement("tr");
      tr.appendChild(cell(faTime(log.createdAt), "mono muted", "زمان"));
      tr.appendChild(cell(log.actor || "system", "mono", "کاربر"));
      const actionTd = document.createElement("td");
      actionTd.dataset.label = "عملیات";
      const failed = /failed/i.test(log.action || "");
      actionTd.appendChild(badge(ACTION_LABELS[log.action] || log.action, failed ? "danger" : "ok"));
      tr.appendChild(actionTd);
      const target = log.targetType ? log.targetType + (log.targetId ? " · " + String(log.targetId).slice(0, 8) : "") : "—";
      tr.appendChild(cell(target, "mono muted", "هدف"));
      tr.appendChild(cell(log.ip || "—", "mono muted", "IP"));
      body.appendChild(tr);
    });
  }

  async function load() {
    const data = await api("/api/dashboard");
    state = data;
    if ($("userChip")) $("userChip").textContent = (data.user && data.user.username) || (window.t ? window.t("مدیر") : "مدیر");
    if (editingInboundId && !(state.inbounds || []).some(function (inbound) { return inbound.id === editingInboundId; })) resetProForm();
    renderMode();
    renderProServers();
    renderServers();
    renderInbounds();
    renderLogs();
  }

  async function loadMe() {
    try {
      const data = await api("/api/auth/me");
      if (data.user && $("userChip")) $("userChip").textContent = data.user.username;
    } catch (e) { /* redirect handled */ }
  }

  // --- System metrics & gauges ---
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
      // traffic sampling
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
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);
    if (trafficSamples.length < 2) return;
    const maxVal = Math.max(1, ...trafficSamples.map(function (s) { return Math.max(s.rx, s.tx); }));
    const n = trafficSamples.length;
    function plot(key, color) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      trafficSamples.forEach(function (s, i) {
        const x = (i / (n - 1)) * w;
        const y = h - (s[key] / maxVal) * (h - 8) - 4;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    plot("rx", "#3ee08a");
    plot("tx", "#f0b757");
    // legend
    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#8fa89b";
    ctx.fillText("RX", 8, 14);
    ctx.fillStyle = "#3ee08a";
    ctx.fillRect(30, 6, 10, 3);
    ctx.fillStyle = "#8fa89b";
    ctx.fillText("TX", 48, 14);
    ctx.fillStyle = "#f0b757";
    ctx.fillRect(70, 6, 10, 3);
  }

  // --- Page switching ---
  function showPage(page) {
    document.querySelectorAll(".page").forEach(function (p) {
      p.hidden = p.id !== "page-" + page;
    });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.page === page);
    });
    document.getElementById("sidebar").classList.remove("open");
    if (page === "dashboard") loadSystem();
  }

  // --- Event wiring ---
  document.querySelectorAll(".nav-item").forEach(function (btn) {
    btn.addEventListener("click", function () { showPage(btn.dataset.page); });
  });
  document.addEventListener("click", function (e) {
    const link = e.target.closest("[data-goto]");
    if (link) { e.preventDefault(); showPage(link.dataset.goto); }
  });

  const hamburgerBtn = $("hamburgerBtn");
  if (hamburgerBtn) {
    hamburgerBtn.addEventListener("click", function () {
      document.getElementById("sidebar").classList.toggle("open");
    });
  }

  // mode buttons
  document.querySelectorAll(".mode-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const next = btn.dataset.mode;
      if (next === state.mode) return;
      try {
        const data = await api("/api/settings/mode", { method: "POST", body: { mode: next } });
        state.mode = data.mode;
        renderMode();
        toast("حالت کاری به " + MODE_LABELS[state.mode] + " تغییر کرد.", "ok");
        await load();
      } catch (e) { toast(e.message, "error"); }
    });
  });

  // server auth toggle
  const serverAuth = $("serverAuth");
  if (serverAuth) {
    serverAuth.addEventListener("change", function () {
      const isKey = this.value === "key";
      if ($("secretLabel")) $("secretLabel").textContent = isKey ? (window.t ? window.t("کلید خصوصی SSH") : "کلید خصوصی SSH") : (window.t ? window.t("رمز SSH") : "رمز SSH");
      if ($("serverSecret")) { $("serverSecret").rows = isKey ? 6 : 3; $("serverSecret").placeholder = isKey ? "-----BEGIN OPENSSH PRIVATE KEY-----" : ""; }
    });
  }

  // server form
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
        if (msg) { msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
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

  // inbound form
  const inboundForm = $("inboundForm");
  if (inboundForm) {
    inboundForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("inboundMessage");
      if (msg) msg.hidden = true;
      const serverId = $("inboundServer").value;
      const payload = { tag: $("inboundTag").value.trim(), port: Number($("inboundPort").value), sni: $("inboundSni").value.trim() };
      if (!editingInboundId && !serverId) {
        if (msg) { msg.textContent = (window.t ? window.t("اول یک سرور ثبت و انتخاب کن.") : "اول یک سرور ثبت و انتخاب کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      if (!payload.tag || !payload.port) {
        if (msg) { msg.textContent = (window.t ? window.t("برچسب و پورت را پر کن.") : "برچسب و پورت را پر کن."); msg.className = "message error"; msg.hidden = false; }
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
      btn.textContent = "در حال اعمال…";
      try {
        const data = await api("/api/servers/" + encodeURIComponent(serverId) + "/apply", { method: "POST", body: {} });
        if (data.ok) toast("کانفیگ روی سرور اعمال شد (" + num(data.inboundCount) + " اتصال).", "ok");
        else toast((data.error && data.error.message) || "اعمال کانفیگ انجام نشد.", "error");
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

  // quick actions
  const qaAddServer = $("qaAddServer");
  if (qaAddServer) qaAddServer.addEventListener("click", function () { showPage("servers"); });
  const qaAddInbound = $("qaAddInbound");
  if (qaAddInbound) qaAddInbound.addEventListener("click", function () { showPage("inbounds"); });
  const qaTestAll = $("qaTestAll");
  if (qaTestAll) qaTestAll.addEventListener("click", testAll);

  // username form
  const usernameForm = $("usernameForm");
  if (usernameForm) {
    usernameForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("usernameMessage");
      if (msg) msg.hidden = true;
      const currentPassword = $("usernameCurrentPass").value;
      const newUsername = $("newUsername").value.trim();
      if (!currentPassword || !newUsername) {
        if (msg) { msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      try {
        const data = await api("/api/settings/username", { method: "POST", body: { currentPassword: currentPassword, newUsername: newUsername } });
        if (data.user && $("userChip")) $("userChip").textContent = data.user.username;
        this.reset();
        if (msg) { msg.textContent = (window.t ? window.t("نام کاربری تغییر کرد.") : "نام کاربری تغییر کرد."); msg.className = "message ok"; msg.hidden = false; }
        toast("نام کاربری تغییر کرد.", "ok");
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
      }
    });
  }

  // password form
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
        if (msg) { msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      if (newPassword !== confirmPassword) {
        if (msg) { msg.textContent = (window.t ? window.t("رمز عبور جدید و تکرار آن یکسان نیست.") : "رمز عبور جدید و تکرار آن یکسان نیست."); msg.className = "message error"; msg.hidden = false; }
        return;
      }
      try {
        await api("/api/settings/password", { method: "POST", body: { currentPassword: currentPassword, newPassword: newPassword } });
        this.reset();
        if (msg) { msg.textContent = (window.t ? window.t("رمز عبور تغییر کرد.") : "رمز عبور تغییر کرد."); msg.className = "message ok"; msg.hidden = false; }
        toast("رمز عبور تغییر کرد.", "ok");
      } catch (e) {
        if (msg) { msg.textContent = e.message; msg.className = "message error"; msg.hidden = false; }
      }
    });
  }

  // --- Background canvas (code rain) ---
  function initBackground() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = $("bgCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const chars = "01アイウエオカキクケコ{}[]<>/\\|=+-*#$%@";
    let cols, drops;
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      cols = Math.floor(canvas.width / 16);
      drops = new Array(cols).fill(0).map(function () { return Math.random() * -50; });
    }
    resize();
    window.addEventListener("resize", resize);
    function draw() {
      ctx.fillStyle = "rgba(4, 7, 6, 0.12)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(62, 224, 138, 0.55)";
      ctx.font = "14px monospace";
      for (let i = 0; i < drops.length; i++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(ch, i * 16, drops[i] * 16);
        if (drops[i] * 16 > canvas.height && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 0.6;
      }
      requestAnimationFrame(draw);
    }
    draw();
  }

  // --- Boot overlay ---
  function runBoot() {
    const overlay = $("bootOverlay");
    const term = $("bootTerminal");
    if (!overlay || !term) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      overlay.hidden = true;
      return;
    }
    const lines = [
      "TERMINAL panel booting...",
      "loading modules: auth, core, ssh, xray",
      "connecting to database...",
      "ready.",
    ];
    term.textContent = "";
    let i = 0;
    function showNext() {
      if (i >= lines.length) {
        setTimeout(function () { overlay.hidden = true; }, 400);
        return;
      }
      const div = document.createElement("div");
      div.className = "boot-line";
      div.style.animationDelay = (i * 0.12) + "s";
      div.textContent = "> " + lines[i];
      term.appendChild(div);
      i++;
      setTimeout(showNext, 280);
    }
    // skip button
    const skip = document.createElement("button");
    skip.className = "boot-skip";
    skip.textContent = "رد کردن";
    skip.addEventListener("click", function () { overlay.hidden = true; });
    term.appendChild(skip);
    showNext();
    // auto close
    setTimeout(function () { overlay.hidden = true; }, 1800);
  }

  // --- Init ---
  loadMe();
  load().then(function () {
    loadSystem();
  }).catch(function (e) { toast(e.message, "error"); });
  if (sysTimer) clearInterval(sysTimer);
  sysTimer = setInterval(loadSystem, 3000);

  // boot + background after DOM ready (deferred scripts run after parse)
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { initBackground(); runBoot(); });
  } else {
    initBackground();
    runBoot();
  }
})();
