(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const t = (s) => (window.t ? window.t(s) : s);

  const authLoading = $("authLoading");
  const loginBox = $("loginBox");
  const setupBox = $("setupBox");
  const loginForm = $("loginForm");
  const setupForm = $("setupForm");
  const message = $("authMessage");
  const retryBtn = $("authRetry");

  let messageKind = "error";

  function showMessage(text, kind) {
    messageKind = kind || "error";
    message.textContent = t(text);
    message.className = "message " + messageKind;
    message.hidden = false;
    message.setAttribute("role", messageKind === "error" ? "alert" : "status");
  }

  function clearMessage() {
    message.hidden = true;
    message.textContent = "";
  }

  function setFieldError(input, invalid) {
    if (!input) return;
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function markInvalid(inputs) {
    inputs.forEach(function (input) { setFieldError(input, !input.value.trim()); });
  }

  async function request(path, options) {
    const opts = options || {};
    const headers = { "X-Requested-With": "terminal" };
    if (opts.body) headers["Content-Type"] = "application/json";
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 15000);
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
      if (err && err.name === "AbortError") throw new Error(t("زمان درخواست تمام شد."));
      throw new Error(t("ارتباط با سرور برقرار نشد."));
    } finally {
      clearTimeout(timer);
    }
    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }
    if (res.status === 429) throw new Error(t("تلاش‌های زیاد. کمی بعد دوباره امتحان کن."));
    if (res.status >= 500) throw new Error(t("خطای سرور. کمی بعد دوباره امتحان کن."));
    if (!res.ok) throw new Error(t(data.message || "درخواست انجام نشد."));
    return data;
  }

  function setLoading(form, loading) {
    const btn = form.querySelector("button[type=submit]");
    const label = btn ? btn.querySelector(".btn-label") : null;
    if (!btn || !label) return;
    if (loading) {
      btn.dataset.idleLabel = label.textContent;
      label.textContent = btn.dataset.loadingLabel || t("در حال پردازش…");
      btn.disabled = true;
      btn.classList.add("is-loading");
      form.dataset.busy = "1";
    } else {
      label.textContent = btn.dataset.idleLabel || label.textContent;
      btn.disabled = false;
      btn.classList.remove("is-loading");
      delete form.dataset.busy;
    }
  }

  async function init() {
    clearMessage();
    retryBtn.hidden = true;
    authLoading.hidden = false;
    loginBox.hidden = true;
    setupBox.hidden = true;
    try {
      const status = await request("/api/setup/status");
      if (status.needsSetup) {
        setupBox.hidden = false;
        const code = $("setupCode");
        if (code) code.focus();
      } else {
        loginBox.hidden = false;
        const username = $("loginUsername");
        if (username) username.focus();
      }
    } catch (e) {
      showMessage(e.message, "error");
      retryBtn.hidden = false;
    } finally {
      authLoading.hidden = true;
    }
  }

  if (retryBtn) retryBtn.addEventListener("click", init);

  if (loginForm) {
    loginForm.dataset.loadingLabel = t("در حال ورود…");
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (loginForm.dataset.busy) return;
      clearMessage();
      const usernameInput = $("loginUsername");
      const passwordInput = $("loginPassword");
      const username = usernameInput.value.trim();
      const password = passwordInput.value;
      markInvalid([usernameInput, passwordInput]);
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
  }

  if (setupForm) {
    setupForm.dataset.loadingLabel = t("در حال ساخت حساب…");
    setupForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (setupForm.dataset.busy) return;
      clearMessage();
      const codeInput = $("setupCode");
      const usernameInput = $("setupUsername");
      const passwordInput = $("setupPassword");
      const setupCode = codeInput.value.trim();
      const username = usernameInput.value.trim();
      const password = passwordInput.value;
      markInvalid([codeInput, usernameInput, passwordInput]);
      if (!setupCode || !username || !password) return showMessage("همه فیلدها را پر کن.", "error");
      if (password.length < 10) {
        setFieldError(passwordInput, true);
        return showMessage("رمز عبور باید حداقل ۱۰ نویسه باشد.", "error");
      }
      setLoading(setupForm, true);
      try {
        await request("/api/auth/setup", { method: "POST", body: { setupCode, username, password } });
        setupForm.reset();
        setupBox.hidden = true;
        loginBox.hidden = false;
        showMessage("حساب مدیر ساخته شد. حالا وارد شو.", "ok");
        const loginUser = $("loginUsername");
        if (loginUser) loginUser.focus();
        setLoading(setupForm, false);
      } catch (e) {
        showMessage(e.message, "error");
        setLoading(setupForm, false);
      }
    });
  }

  window.addEventListener("terminal:lang", function () {
    if (!message.hidden && message.textContent) {
      message.textContent = t(message.textContent);
    }
    if (loginForm) loginForm.dataset.loadingLabel = t("در حال ورود…");
    if (setupForm) setupForm.dataset.loadingLabel = t("در حال ساخت حساب…");
  });

  init();
})();
