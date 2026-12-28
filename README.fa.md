# TERMINAL Panel

پنل مدیریت مستقل VPS و VPN. رابط وب با Node.js، SQLite و جاوااسکریپت ساده (بدون فریمورک).

## نصب روی VPS لینوکسی (یک دستور)

این دستور را روی VPS تازه (اوبونتو/دبیان یا هر لینوکس دارای systemd) با کاربر root اجرا کن.
اسکریپت نسخه ثابت Node.js را نصب می‌کند و پنل را به‌صورت سرویس systemd راه می‌اندازد؛ اگر
systemd نبود و Docker نصب بود، از Docker استفاده می‌کند.

اول اسکریپت را ببین (پیشنهادی):
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --public-host YOUR_SERVER_IP
```
یا بعد از بررسی، همان دستور یک‌خطی:
```
curl -fsSL https://raw.githubusercontent.com/terminal-rty/terminal-panel/main/install.sh | sudo bash -s -- --public-host YOUR_SERVER_IP
```
اگر IP عمومی سرور خودکار تشخیص داده شود، `--public-host` اختیاری است. این نصب‌کننده:
- فایل محرمانه `/etc/terminal-panel/terminal-panel.env` را فقط برای root با کلید اصلی تصادفی و
  `TERMINAL_SETUP_MODE=token` می‌سازد (بدون رمز پیش‌فرض و بدون حالت راه‌اندازی باز)؛
- برنامه را در `/opt/terminal-panel` نصب می‌کند و داده‌ها را در `/var/lib/terminal-panel` نگه
  می‌دارد (در حالت Docker، ولوم `terminal-panel-data` روی `/data`)؛
- گره محلی **Local Node** را با VLESS + REALITY روی پورت TCP `24443` فعال می‌کند؛
- فایروال را تغییر نمی‌دهد؛ خودت پورت TCP `4100` (پنل) و TCP `24443` (VPN) را در فایروال و
  پنل سرویس‌دهنده باز کن.

برای استفاده روی اینترنت، پنل را پشت HTTPS (مثل Caddy یا Nginx) بگذار یا با
`--bind 127.0.0.1 --public-url https://panel.example.com` فقط روی localhost باز کن. کد راه‌اندازی
را از `journalctl -u terminal-panel -n 100 --no-pager` (یا در حالت Docker از
`docker logs terminal-panel`) بخوان، `http://YOUR_SERVER_IP:4100/login.html` را باز کن، حساب
مدیر را با رمز قوی خودت بساز، کمی صبر کن تا Local Node و AUTO آماده شوند، بعد از صفحه **کاربران**
لینک VLESS یا QR کاربر پیش‌فرض را کپی کن. برای به‌روزرسانی، همین اسکریپت را دوباره اجرا کن؛
تنظیمات و داده‌های قبلی حفظ می‌شوند. راهنمای کامل و گزینه‌ها: [docs/INSTALLATION.md](docs/INSTALLATION.md).

## دیپلوی یک‌کلیکی روی Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template/terminal-panel?utm_medium=integration&utm_source=button&utm_campaign=generic)

با این قالب، پنل و یک گره محلی Xray با پروتکل VLESS + REALITY در همان سرویس Railway اجرا می‌شوند؛
نیازی به VPS جدا، SSH یا systemd نیست.

1. روی دکمه **Deploy on Railway** بزن و وارد حساب Railway شو.
2. صبر کن تا استقرار تمام شود. Railway خودش ولوم `/data`، دامنه HTTPS و TCP Proxy را می‌سازد.
   اگر دامنه‌ای نمایش داده نشد، در سرویس پنل به **Settings → Networking → Generate Domain** برو و
   مطمئن شو پورت مقصد `8080` است.
3. دامنه پنل را باز کن، نام کاربری و رمز عبور مدیر را انتخاب کن و حساب را بساز. در حالت یک‌کلیکی
   کد راه‌اندازی لازم نیست.
4. کمی صبر کن تا پنل هنگام اولین ورود، Xray را نصب کند و گره **Local Node** را خودکار بسازد.
5. به صفحه **کاربران** برو و لینک VLESS یا QR کاربر پیش‌فرض را کپی کن.

نکته امنیتی: حالت راه‌اندازی باز فقط تا قبل از ساخته‌شدن اولین مدیر کار می‌کند و بعد از آن برای همیشه
بسته می‌شود؛ پس حساب مدیر را بلافاصله بعد از دیپلوی بساز. در پلن رایگان Railway سرویس در بی‌کاری
می‌خوابد و محدودیت اعتبار مصرف و حجم ولوم وجود دارد. جزئیات بیشتر در [راهنمای میزبانی فارسی](docs/CLOUD-HOSTING.fa.md) و [سازگاری میزبانی](docs/HOSTING.md).

## اجرای تک‌پورت روی Pterodactyl / KataBump (Node.js 26، فقط یک پورت عمومی)

اگر سرور فقط یک پورت TCP باز دارد (مثلاً `20275`)، برنامه را با فایل ریشه `index.js` و دستور
`node index.js` اجرا کن. پنل و VLESS + REALITY از همین یک پورت استفاده می‌کنند: فرانت SNI موجود در
TLS ClientHello را می‌خواند، اتصال‌های REALITY را خام به Xray محلی روی `127.0.0.1:<پورت عمومی + 1>`
(برای `20275` یعنی `20276`) می‌فرستد و بقیهٔ اتصال‌ها را با HTTPS پنل پاسخ می‌دهد (گواهی self-signed
در `data/tls/` در اولین اجرا ساخته می‌شود).

این فایل‌ها را در `/home/container` آپلود کن:
- `index.js`
- پوشهٔ `panel/` (بدون `panel/node_modules` و `panel/data`؛ اولین اجرا خودش در `panel/`
  دستور `npm ci --omit=dev --ignore-scripts` را اجرا می‌کند)
- `terminal-logo.webp`

دستور اجرا (Startup Command): `node index.js`

پیش‌فرض‌های `index.js`: `TERMINAL_SINGLE_PORT=1`، `TERMINAL_HOST=0.0.0.0`،
`TERMINAL_SETUP_MODE=open`، `TERMINAL_LOCAL_XRAY=1` و `TERMINAL_LOCAL_XRAY_AUTO=1`. پورت عمومی از
`PORT` یا `TERMINAL_PORT` یا `SERVER_PORT` خوانده می‌شود و اگر نبود `20275` است. داده‌ها در
`/home/container/data` ذخیره می‌شوند؛ آن را نگه دار.

`https://YOUR_SERVER_IP:20275/login.html` را باز کن، هشدار گواهی self-signed را بپذیر و حساب مدیر
را فوراً بساز (راه‌اندازی باز بعد از ساخت اولین مدیر برای همیشه بسته می‌شود). اولین بازکردن داشبورد
صبر می‌کند تا Xray نصب و **Local Node** ساخته شود؛ بعد از صفحهٔ **کاربران** لینک VLESS یا QR کاربر
پیش‌فرض را کپی کن. اگر هاست عمومی خودکار تشخیص داده نشد (مثلاً `SERVER_IP=0.0.0.0`)، متغیر
`TERMINAL_LOCAL_PUBLIC_HOST` را با IP یا دامنهٔ عمومی سرور در Startup Variables تنظیم کن، یا در پنل
یک سرور Local با پورت عمومی `20275` دستی بساز. همهٔ لینک‌های AUTO و PRO روی همان پورت عمومی `20275`
هستند؛ هر inbound محلی PRO به SNI یکتا و یک پورت داخلی آزاد روی loopback نیاز دارد (نه `20275`).
برای گواهی اختصاصی، `TERMINAL_TLS_CERT` و `TERMINAL_TLS_KEY` را با هم تنظیم کن.

## ویژگی‌ها

- طراحی موبایل‌اول با تم تیره سبز/مشکی، تم روشن سبز/سفید و حالت پیش‌فرض سیستم.
- فارسی (راست‌به‌چپ) و انگلیسی (چپ‌به‌راست) با فونت‌های محلی وزیرمتن، Space Grotesk و Space Mono.
- راه‌اندازی اولیه امن با کد یک‌بارمصرف و رمز دلخواه مالک؛ حالت راه‌اندازی باز اختیاری برای دیپلوی
  تازه یک‌کلیکی. بدون حساب پیش‌فرض admin/admin.
- مدیریت سرورها، تست اتصال SSH، نصب خودکار Xray و اینباندهای VLESS + REALITY در حالت AUTO و PRO.
- گره محلی Xray روی خود هاست پنل (نصب‌کننده VPS، قالب یک‌کلیکی Railway یا Docker) بدون SSH و systemd.
- کاربران VPN با حجم، انقضا، لینک اشتراک و QR؛ اعمال محدودیت‌ها روی هسته Xray.
- لاگ فعالیت با صفحه‌بندی، فیلتر دسته‌بندی و بازه تاریخ.
- مدیریت بکاپ: ساخت بکاپ سالم SQLite، بررسی سلامت و راهنمای بازگردانی محلی.
- ذخیره امن رمزها و کانفیگ‌ها با AES-256-GCM.

## اجرا

```
cd panel
npm ci
node server.js
```

سپس `http://127.0.0.1:4100/login.html` را باز کن و با کد راه‌اندازی، حساب مالک را بساز.

با داکر:

```
docker compose up -d --build
docker compose logs -f terminal-panel
```

داده‌ها (پایگاه داده، کلید اصلی، بکاپ‌ها) در مسیر `/data` ذخیره می‌شوند. برای ماندگاری، یک ولوم به `/data` وصل کن.

## تست

```
cd panel && npm test
```

تست‌های مرورگر بدون Chromium به‌صورت خودکار skip می‌شوند.

## مستندات

- [نصب](docs/INSTALLATION.md) · [داکر](docs/DOCKER.md) · [CI](docs/CI.md) · [تنظیمات](docs/CONFIGURATION.md) · [عیب‌یابی](docs/TROUBLESHOOTING.md)
- [بکاپ](docs/BACKUP.md) · [بازگردانی](docs/RESTORE.md) · [بازیابی](docs/RECOVERY.md) · [ارتقا](docs/UPGRADE.md) · [برگشت](docs/ROLLBACK.md)
- [میزبانی](docs/HOSTING.md) · [میزبانی ابری (فارسی)](docs/CLOUD-HOSTING.fa.md) · [پرامپت بازطراحی رابط و رفع باگ](docs/UI-REDESIGN-PROMPT.md) · [نسخه‌ها](docs/VERSIONING.md) · [ماتریس پذیرش](docs/ACCEPTANCE-MATRIX.md) · [جزئیات پنل](panel/README.md)

## نسخه و نصب

نسخه TERMINAL Panel برابر `0.1.0` است (`VERSION` و `panel/package.json`). Free VPS Hunter در ریشه پروژه محصول جداست و نسخه مستقل `1.4.0` دارد. برای VPS از دستور `install.sh` بالا استفاده کن؛ روش‌های محلی Node/Docker و مسیر ابری یک‌کلیکی Railway جایگزین‌های آن هستند.

## محدودیت‌ها

- اسکریپت نصب VPS (`install.sh`، با `--setup-mode token|open` و پیش‌فرض `token`) با تست‌های محلی
  پوشه آزمایشی، جریان Docker ساختگی و بررسی نحو/آرگومان بررسی شده است؛ اجرای واقعی روی VPS و مسیر
  Docker آن هنوز در این محیط تأیید نشده است (`scripts/test-install.sh`).
- گره محلی Xray و جریان کامل قالب یک‌کلیکی Railway به‌صورت زنده روی Railway تأیید شده‌اند؛ نصب و اعمال
  Xray روی VPS واقعی از طریق SSH فقط با شبیه‌ساز محلی تست شده است.
- ساخت ایمیج و اجرای داکر در GitHub Actions CI و یک دیپلوی Railway تأیید شده‌اند؛ Docker روی سیستم
  محلی محیط توسعه نصب نیست.
- بازگردانی بکاپ از داخل وب انجام نمی‌شود؛ اسکریپت `panel/scripts/restore.mjs` با پنل متوقف‌شده استفاده می‌شود.
- VPS Hunter محصول جداست و جزو این نسخه پنل نیست.

## مجوز

کد پروژه تحت مجوز MIT است (`LICENSE`). فونت‌های محلی تحت SIL OFL 1.1 هستند و شرایط خودشان را دارند (به `panel/public/fonts/README.md` نگاه کن).
