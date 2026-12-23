(function () {
  "use strict";

  const loginBox = document.getElementById("loginBox");
  const setupBox = document.getElementById("setupBox");
  const loginForm = document.getElementById("loginForm");
  const setupForm = document.getElementById("setupForm");
  const message = document.getElementById("authMessage");

  function showMessage(text, kind) {
    message.textContent = (window.t ? window.t(text) : text);
    message.className = "message " + (kind || "error");
    message.hidden = false;
  }

  function clearMessage() {
    message.hidden = true;
    message.textContent = "";
  }

  async function request(path, options) {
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
    if (!res.ok) throw new Error(data.message || "درخواست انجام نشد.");
    return data;
  }

  function setLoading(form, loading) {
    const btn = form.querySelector("button[type=submit]");
    if (btn) btn.disabled = loading;
  }

  async function init() {
    try {
      const status = await request("/api/setup/status");
      if (status.needsSetup) {
        loginBox.hidden = true;
        setupBox.hidden = false;
      } else {
        loginBox.hidden = false;
        setupBox.hidden = true;
        document.getElementById("loginUsername").focus();
      }
    } catch (e) {
      showMessage("ارتباط با سرور برقرار نشد.", "error");
    }
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearMessage();
    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;
    if (!username || !password) return showMessage("نام کاربری و رمز عبور را وارد کن.", "error");
    setLoading(loginForm, true);
    try {
      await request("/api/auth/login", { method: "POST", body: { username, password } });
      showMessage("ورود موفق بود. در حال باز کردن پنل...", "ok");
      window.location.href = "/";
    } catch (e) {
      showMessage(e.message, "error");
      setLoading(loginForm, false);
    }
  });

  setupForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearMessage();
    const setupCode = document.getElementById("setupCode").value.trim();
    const username = document.getElementById("setupUsername").value.trim();
    const password = document.getElementById("setupPassword").value;
    if (!setupCode || !username || !password) return showMessage("همه فیلدها را پر کن.", "error");
    if (password.length < 10) return showMessage("رمز عبور باید حداقل ۱۰ نویسه باشد.", "error");
    setLoading(setupForm, true);
    try {
      await request("/api/auth/setup", { method: "POST", body: { setupCode, username, password } });
      setupForm.reset();
      setupBox.hidden = true;
      loginBox.hidden = false;
      showMessage("حساب مدیر ساخته شد. حالا وارد شو.", "ok");
      document.getElementById("loginUsername").focus();
    } catch (e) {
      showMessage(e.message, "error");
      setLoading(setupForm, false);
    }
  });

  init();
})();
