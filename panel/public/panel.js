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

  function toast(text, kind) {
    const el = $("toast");
    el.textContent = (window.t ? window.t(text) : text);
    el.className = "toast show " + (kind || "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.className = "toast";
    }, 3200);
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
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }
    if (res.status === 401) {
      window.location.href = "/login.html";
      throw new Error("ابتدا وارد شو.");
    }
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
    $("statServers").textContent = num(stats.servers || 0);
    $("statInbounds").textContent = num(stats.inbounds || 0);
    $("statLogs").textContent = num(stats.logs || 0);
    $("statMode").textContent = MODE_LABELS[state.mode] || "AUTO";
  }

  function resetProForm() {
    editingInboundId = null;
    $("inboundForm").reset();
    $("inboundServer").disabled = false;
    $("inboundTag").value = "";
    $("inboundPort").value = "";
    $("inboundSni").value = DEFAULT_SNI;
    $("inboundSubmit").textContent = (window.t ? window.t("افزودن اتصال") : "افزودن اتصال");
    $("inboundSubmit").disabled = false;
    $("inboundCancel").hidden = true;
    $("inboundMessage").hidden = true;
  }

  function renderMode() {
    document.querySelectorAll(".mode-btn").forEach(function (btn) {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const isPro = state.mode === "pro";
    $("proBody").hidden = !isPro;
    $("proModeHint").hidden = isPro;
    $("applyBtn").disabled = !isPro;
    if (!isPro) resetProForm();
    renderStats();
  }

  function renderProServers() {
    const select = $("inboundServer");
    const editing = (state.inbounds || []).find(function (inbound) {
      return inbound.id === editingInboundId;
    });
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
    $("inboundSubmit").disabled = servers.length === 0;
    $("applyBtn").disabled = state.mode !== "pro" || servers.length === 0;
  }

  function renderServers() {
    const body = $("serversBody");
    body.textContent = "";
    const servers = state.servers || [];
    $("serversEmpty").hidden = servers.length > 0;
    servers.forEach(function (server) {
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
      testBtn.addEventListener("click", function () {
        testServer(server, testBtn);
      });
      group.appendChild(testBtn);
      const hasAuto = (state.inbounds || []).some(function (inbound) {
        return inbound.serverId === server.id && inbound.modeOrigin === "auto";
      });
      const autoBtn = document.createElement("button");
      autoBtn.type = "button";
      autoBtn.className = "btn btn-primary btn-sm";
      autoBtn.textContent = hasAuto ? "AUTO فعال" : "راه‌اندازی AUTO";
      autoBtn.disabled = hasAuto;
      if (!hasAuto) {
        autoBtn.addEventListener("click", function () {
          autoSetup(server, autoBtn);
        });
      }
      group.appendChild(autoBtn);
      actionTd.appendChild(group);
      tr.appendChild(actionTd);
      body.appendChild(tr);
    });
  }

  async function autoSetup(server, btn) {
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = "در حال راه‌اندازی…";
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/auto-setup", { method: "POST", body: {} });
      if (data.ok) {
        toast("Xray نصب شد و اتصال AUTO ساخته شد.", "ok");
      } else {
        toast((data.error && data.error.message) || "راه‌اندازی AUTO انجام نشد.", "error");
      }
      await load();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  function renderInbounds() {
    const body = $("inboundsBody");
    body.textContent = "";
    const inbounds = state.inbounds || [];
    $("inboundsEmpty").hidden = inbounds.length > 0;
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
        copyBtn.addEventListener("click", function () {
          copyLink(inbound.link);
        });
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
        toggleBtn.addEventListener("click", function () {
          toggleInbound(inbound, toggleBtn);
        });
        group.appendChild(toggleBtn);
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn btn-ghost btn-sm";
        editBtn.textContent = "ویرایش";
        editBtn.addEventListener("click", function () {
          startEditInbound(inbound);
        });
        group.appendChild(editBtn);
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "btn btn-danger btn-sm";
        deleteBtn.textContent = "حذف";
        deleteBtn.addEventListener("click", function () {
          deleteInbound(inbound);
        });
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
    $("inboundServer").value = inbound.serverId;
    $("inboundServer").disabled = true;
    $("inboundTag").value = inbound.tag;
    $("inboundPort").value = String(inbound.listenPort);
    let sni = DEFAULT_SNI;
    try {
      sni = new URL(inbound.link).searchParams.get("sni") || DEFAULT_SNI;
    } catch (e) {
      sni = DEFAULT_SNI;
    }
    $("inboundSni").value = sni;
    $("inboundSubmit").textContent = (window.t ? window.t("ذخیره تغییرات") : "ذخیره تغییرات");
    $("inboundCancel").hidden = false;
    $("inboundMessage").hidden = true;
    $("proCard").scrollIntoView({ behavior: "smooth", block: "start" });
    $("inboundTag").focus();
  }

  async function toggleInbound(inbound, btn) {
    btn.disabled = true;
    try {
      const data = await api("/api/inbounds/" + encodeURIComponent(inbound.id), {
        method: "PUT",
        body: { enabled: !inbound.enabled },
      });
      toast(data.inbound && data.inbound.enabled ? "اتصال فعال شد." : "اتصال غیرفعال شد.", "ok");
      await load();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
    }
  }

  async function deleteInbound(inbound) {
    if (!window.confirm("اتصال «" + inbound.tag + "» از پنل حذف شود؟")) return;
    try {
      await api("/api/inbounds/" + encodeURIComponent(inbound.id), { method: "DELETE" });
      if (editingInboundId === inbound.id) resetProForm();
      toast("اتصال حذف شد. برای حذف از سرور، کانفیگ را اعمال کن.", "ok");
      await load();
    } catch (e) {
      toast(e.message, "error");
    }
  }

  async function copyLink(link) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link);
      } else {
        const area = document.createElement("textarea");
        area.value = link;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(area);
        if (!ok) throw new Error("copy failed");
      }
      toast("لینک اتصال کپی شد. آن را محرمانه نگه دار.", "ok");
    } catch (e) {
      toast("کپی لینک ممکن نشد. لینک را دستی انتخاب و کپی کن.", "error");
    }
  }

  async function testServer(server, btn) {
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = "در حال تست…";
    try {
      const data = await api("/api/servers/" + encodeURIComponent(server.id) + "/test", { method: "POST", body: {} });
      if (data.ok) {
        toast("اتصال برقرار شد (" + num(data.latencyMs) + " میلی‌ثانیه).", "ok");
      } else {
        toast((data.error && data.error.message) || "تست اتصال انجام نشد.", "error");
      }
      await load();
    } catch (e) {
      toast(e.message, "error");
      btn.disabled = false;
      btn.textContent = oldText;
    }
  }

  function renderLogs() {
    const body = $("logsBody");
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
    $("userChip").textContent = (window.t ? window.t("مدیر") : "مدیر");
    if (editingInboundId && !(state.inbounds || []).some(function (inbound) { return inbound.id === editingInboundId; })) {
      resetProForm();
    }
    renderMode();
    renderProServers();
    renderServers();
    renderInbounds();
    renderLogs();
  }

  async function loadMe() {
    try {
      const data = await api("/api/auth/me");
      if (data.user) $("userChip").textContent = data.user.username;
    } catch (e) {
      /* api() redirects on 401 */
    }
  }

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
      } catch (e) {
        toast(e.message, "error");
      }
    });
  });

  $("serverAuth").addEventListener("change", function () {
    const isKey = this.value === "key";
    $("secretLabel").textContent = isKey ? (window.t ? window.t("کلید خصوصی SSH") : "کلید خصوصی SSH") : (window.t ? window.t("رمز SSH") : "رمز SSH");
    $("serverSecret").rows = isKey ? 6 : 3;
    $("serverSecret").placeholder = isKey ? "-----BEGIN OPENSSH PRIVATE KEY-----" : "";
  });

  $("serverForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    const msg = $("serverMessage");
    msg.hidden = true;
    const payload = {
      name: $("serverName").value.trim(),
      host: $("serverHost").value.trim(),
      sshPort: Number($("serverPort").value),
      sshUser: $("serverUser").value.trim(),
      authType: $("serverAuth").value,
      secret: $("serverSecret").value,
    };
    if (!payload.name || !payload.host || !payload.sshUser || !payload.secret.trim()) {
      msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن.");
      msg.className = "message error";
      msg.hidden = false;
      return;
    }
    const btn = $("addServerBtn");
    btn.disabled = true;
    try {
      await api("/api/servers", { method: "POST", body: payload });
      this.reset();
      $("serverPort").value = "22";
      $("serverUser").value = "root";
      $("serverAuth").value = "password";
      $("serverAuth").dispatchEvent(new Event("change"));
      toast("سرور ثبت شد و اطلاعات محرمانه رمزنگاری شد.", "ok");
      await load();
    } catch (e) {
      msg.textContent = e.message;
      msg.className = "message error";
      msg.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });

  $("inboundForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    const msg = $("inboundMessage");
    msg.hidden = true;
    const serverId = $("inboundServer").value;
    const payload = {
      tag: $("inboundTag").value.trim(),
      port: Number($("inboundPort").value),
      sni: $("inboundSni").value.trim(),
    };
    if (!editingInboundId && !serverId) {
      msg.textContent = (window.t ? window.t("اول یک سرور ثبت و انتخاب کن.") : "اول یک سرور ثبت و انتخاب کن.");
      msg.className = "message error";
      msg.hidden = false;
      return;
    }
    if (!payload.tag || !payload.port) {
      msg.textContent = (window.t ? window.t("برچسب و پورت را پر کن.") : "برچسب و پورت را پر کن.");
      msg.className = "message error";
      msg.hidden = false;
      return;
    }
    const btn = $("inboundSubmit");
    btn.disabled = true;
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
        $("inboundServer").value = serverId;
      }
    } catch (e) {
      msg.textContent = e.message;
      msg.className = "message error";
      msg.hidden = false;
      btn.disabled = false;
    }
  });

  $("inboundCancel").addEventListener("click", function () {
    resetProForm();
    renderProServers();
  });

  $("applyBtn").addEventListener("click", async function () {
    const btn = this;
    const serverId = $("inboundServer").value;
    if (!serverId) {
      toast("اول یک سرور انتخاب کن.", "error");
      return;
    }
    const oldText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "در حال اعمال…";
    try {
      const data = await api("/api/servers/" + encodeURIComponent(serverId) + "/apply", { method: "POST", body: {} });
      if (data.ok) {
        toast("کانفیگ روی سرور اعمال شد (" + num(data.inboundCount) + " اتصال).", "ok");
      } else {
        toast((data.error && data.error.message) || "اعمال کانفیگ انجام نشد.", "error");
      }
      await load();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      btn.textContent = oldText;
      btn.disabled = state.mode !== "pro" || !(state.servers || []).length;
    }
  });

  $("refreshBtn").addEventListener("click", async function () {
    try {
      await load();
      toast("به‌روزرسانی شد.", "ok");
    } catch (e) {
      toast(e.message, "error");
    }
  });

  $("logoutBtn").addEventListener("click", async function () {
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
    } catch (e) {
      /* ignore */
    }
    window.location.href = "/login.html";
  });

  // --- Page switching ---
  function showPage(page) {
    document.querySelectorAll(".page").forEach(function (p) {
      p.hidden = p.id !== "page-" + page;
    });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.page === page);
    });
    // close sidebar on mobile
    document.getElementById("sidebar").classList.remove("open");
  }

  document.querySelectorAll(".nav-item").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showPage(btn.dataset.page);
    });
  });

  // data-goto links
  document.addEventListener("click", function (e) {
    const link = e.target.closest("[data-goto]");
    if (link) {
      e.preventDefault();
      showPage(link.dataset.goto);
    }
  });

  // sidebar toggle (mobile)
  const sidebarToggle = $("sidebarToggle");
  if (sidebarToggle) {
    sidebarToggle.addEventListener("click", function () {
      document.getElementById("sidebar").classList.toggle("open");
    });
  }

  // --- Username change form ---
  const usernameForm = $("usernameForm");
  if (usernameForm) {
    usernameForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("usernameMessage");
      msg.hidden = true;
      const currentPassword = $("usernameCurrentPass").value;
      const newUsername = $("newUsername").value.trim();
      if (!currentPassword || !newUsername) {
        msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن.");
        msg.className = "message error";
        msg.hidden = false;
        return;
      }
      try {
        const data = await api("/api/settings/username", { method: "POST", body: { currentPassword: currentPassword, newUsername: newUsername } });
        if (data.user) {
          $("userChip").textContent = data.user.username;
        }
        this.reset();
        msg.textContent = (window.t ? window.t("نام کاربری تغییر کرد.") : "نام کاربری تغییر کرد.");
        msg.className = "message ok";
        msg.hidden = false;
        toast("نام کاربری تغییر کرد.", "ok");
      } catch (e) {
        msg.textContent = e.message;
        msg.className = "message error";
        msg.hidden = false;
      }
    });
  }

  // --- Password change form ---
  const passwordForm = $("passwordForm");
  if (passwordForm) {
    passwordForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const msg = $("passwordMessage");
      msg.hidden = true;
      const currentPassword = $("passwordCurrentPass").value;
      const newPassword = $("newPassword").value;
      const confirmPassword = $("confirmPassword").value;
      if (!currentPassword || !newPassword) {
        msg.textContent = (window.t ? window.t("همه فیلدها را پر کن.") : "همه فیلدها را پر کن.");
        msg.className = "message error";
        msg.hidden = false;
        return;
      }
      if (newPassword !== confirmPassword) {
        msg.textContent = (window.t ? window.t("رمز عبور جدید و تکرار آن یکسان نیست.") : "رمز عبور جدید و تکرار آن یکسان نیست.");
        msg.className = "message error";
        msg.hidden = false;
        return;
      }
      try {
        await api("/api/settings/password", { method: "POST", body: { currentPassword: currentPassword, newPassword: newPassword } });
        this.reset();
        msg.textContent = (window.t ? window.t("رمز عبور تغییر کرد.") : "رمز عبور تغییر کرد.");
        msg.className = "message ok";
        msg.hidden = false;
        toast("رمز عبور تغییر کرد.", "ok");
      } catch (e) {
        msg.textContent = e.message;
        msg.className = "message error";
        msg.hidden = false;
      }
    });
  }

  // refresh logs button on logs page
  const refreshLogsBtn = $("refreshLogsBtn");
  if (refreshLogsBtn) {
    refreshLogsBtn.addEventListener("click", async function () {
      try {
        await load();
        toast("به‌روزرسانی شد.", "ok");
      } catch (e) {
        toast(e.message, "error");
      }
    });
  }

  loadMe();
  load().catch(function (e) {
    toast(e.message, "error");
  });
})();
