# HANDOFF — پروژه TERMINAL + Free VPS Hunter

## به‌روزرسانی ۲۰۲۶-۱۲-۲۸ — حالت تک‌پورت Pterodactyl/KataBump (Node.js 26، فقط پورت ۲۰۲۷۵)

- برای سرور Katabump با فقط یک پورت عمومی `20275` و Node.js 26، ورودی ریشه `index.js` اضافه شد. آپلود در `/home/container`: `index.js`، پوشهٔ `panel/` (بدون `panel/node_modules` و `panel/data`) و `terminal-logo.webp`؛ دستور اجرا: `node index.js`. اولین اجرا وابستگی‌های production را با `npm ci --omit=dev --ignore-scripts` نصب می‌کند و پیش‌فرض‌ها (`TERMINAL_SINGLE_PORT=1`، `TERMINAL_HOST=0.0.0.0`، `TERMINAL_SETUP_MODE=open`، `TERMINAL_LOCAL_XRAY=1`، `TERMINAL_LOCAL_XRAY_AUTO=1`) را اعمال می‌کند؛ پورت از `PORT`/`TERMINAL_PORT`/`SERVER_PORT` و در نهایت `20275` خوانده می‌شود.
- فرانت `panel/lib/single-port.js` روی همان پورت `20275` با TLS ClientHello SNI کار می‌کند: اتصال‌های REALITY خام به Xray محلی روی `127.0.0.1:20276` (پورت عمومی + 1) و بقیه به پنل HTTPS می‌رسند. پنل گواهی self-signed داخلی (بدون openssl) در `data/tls/` با مجوز `0600` و SAN برای localhost و هاست/IP عمومی می‌سازد و دوباره استفاده می‌کند (یا `TERMINAL_TLS_CERT`/`TERMINAL_TLS_KEY`). همهٔ لینک‌های AUTO و PRO روی پورت عمومی `20275` هستند؛ SNI تکراری و پورت عمومی به‌عنوان پورت loopback با 409 رد می‌شوند و فرم PRO یک پورت بالا و آزاد پیشنهاد می‌دهد (کانتینر Pterodactyl معمولاً non-root است و 443 را نمی‌تواند bind کند).
- اگر هاست عمومی خودکار تشخیص داده نشد (مثلاً `SERVER_IP=0.0.0.0`) متغیر `TERMINAL_LOCAL_PUBLIC_HOST` را تنظیم کن یا سرور Local را دستی با پورت عمومی `20275` بساز. داده‌ها در `/home/container/data` می‌مانند تا وقتی سرور بازسازی/نصب مجدد نشود. حالت‌های VPS/Docker/Railway و سرورهای SSH از قبل تغییری نکرده‌اند.
- مستندات: READMEها، `docs/INSTALLATION.md` (Option D)، `docs/HOSTING.md`، `docs/CLOUD-HOSTING.fa.md`، `docs/CONFIGURATION.md`، `docs/TROUBLESHOOTING.md`، `docs/ACCEPTANCE-MATRIX.md`، `panel/README.md` و `.project/*`. تست `panel/test/single-port.test.js` (۱۱ تست) اضافه شد. اعتبارسنجی محلی با Node v24.24.0 انجام شد؛ Node 26 و سرور زندهٔ KataBump در این محیط نبودند و تأییدنشده‌اند.

## به‌روزرسانی ۲۰۲۶-۱۲-۲۷ — حذف همهٔ سایت‌های میزبانی اضافه‌شده به‌جز Railway

- درخواست مالک: حذف همهٔ سایت‌های میزبانی که در GitHub اضافه شده بودند به‌جز Railway.
- وضعیت فعلی GitHub (شاخه `docs/railway-only-hosting`): فقط Railway به‌عنوان میزبان ابری شخص ثالث در `README.md`، `README.fa.md`، `docs/HOSTING.md`، `docs/CLOUD-HOSTING.fa.md`، `docs/INSTALLATION.md` و `docs/ACCEPTANCE-MATRIX.md` مانده است. همهٔ دکمه‌ها/بخش‌ها/لینک‌های Selfhost.dev، Natbox.io، Weeny Cloud، KmerHosting، Vertex Nodes، MS HOST، Solare و CreateOS حذف شدند.
- استک Oracle Cloud حذف شد: `cloud-init.yaml`، `compute.tf`، `network.tf`، `outputs.tf`، `variables.tf` و `versions.tf` از مخزن پاک شدند؛ ارجاع‌های آن‌ها از `.dockerignore`، `.gitignore`، `scripts/verify-standalone.sh` و `scripts/build-source-archives.sh` برداشته شد. بخش Oracle از `docs/TROUBLESHOOTING.md` و راهنماها حذف شد.
- امکانات مستقل از ارائه‌دهنده حفظ شدند: `install.sh` (از جمله `--setup-mode token|open`)، `scripts/test-install.sh`، Railway one-click template و مستندات نصب VPS/Docker. `docs/UI-REDESIGN-PROMPT.md` دست‌نخورده ماند.
- رکوردهای قدیمی Oracle/بدون‌کارت در `CHANGELOG.md`، `HANDOFF.md`، `TASKS.md`، `ROADMAP.md` و `.project/*` تاریخی هستند؛ در ابتدای فایل‌های وضعیت، حذف و وضعیت فعلی ثبت شده است. اعتبارسنجی: `git diff --check`، `bash -n` اسکریپت‌های تغییریافته، `bash scripts/test-install.sh` (شامل حالت open) و تست‌های مرتبط پنل.

## به‌روزرسانی ۲۰۲۶-۱۲-۲۷ — همهٔ گزینه‌های بدون کارت، دکمه‌های کنار‌هم روی گیت‌هاب و پرامپت بازطراحی UI

- PR #10 روی `main` ادغام شد (`5fcc740`): `install.sh` روی `main` فعال است، `--setup-mode open` و استک Oracle اضافه شدند؛ CI اصلی (`52086662401`) سبز است. شاخهٔ مستندات جدید `feature/no-card-providers-ui-prompt` است.
- همهٔ گزینه‌های قابل‌استفادهٔ بدون کارت (با هر مشخصات/محدودیت، بدون حذف به‌خاطر کوچک‌بودن) اضافه شدند: Selfhost.dev، Natbox.io، Weeny Cloud، KmerHosting، Vertex Nodes، MS HOST، Solare و CreateOS. Oracle کارت می‌خواهد و جدا با هشدار آمده و در ردیف بدون کارت نیست. vpsfree.io، NeoHeberg، Simafri و ReadyServer به‌خاطر منع VPN/پروکسی/relay در قوانین حذف شدند.
- ردیف دکمه/بج‌های کنار‌هم (مثل Railway، بدون فاصله) با لینک مستقیم به صفحهٔ هر ارائه‌دهنده در `README.md`، `README.fa.md`، `docs/HOSTING.md` و `docs/CLOUD-HOSTING.fa.md` اضافه شد. فقط Railway زنده تأیید شده؛ هر هشت گزینهٔ دیگر فقط مستندات/قوانین رسمی (۲۰۲۶-۱۲-۲۷) هستند و زنده تست نشده‌اند.
- نکات مهم هر گزینه ثبت شد: Selfhost.dev دیسک دائمی `/data` در تک‌کانتینر GitHub ندارد؛ Natbox.io رم ۲۵۶ مگ/کد تلگرام/VPN فقط شخصی؛ Weeny رایگان می‌خوابد و پورت مستقیم را می‌بندد؛ KmerHosting پورت TCP خام اضافه ندارد و Local Node مستقیم ممکن نیست؛ Vertex پیش‌فرض فقط IPv6 است؛ MS HOST ماندگاری/پورت رایگان نامشخص؛ Solare مشخصات/پورت بعد از ثبت‌نام و رایگان غیردائمی؛ CreateOS اعتباری و ماندگاری/TCP نامشخص (Sandbox جداگانه مناسب نیست).
- پرامپت آمادهٔ فارسی در `docs/UI-REDESIGN-PROMPT.md` ساخته شد: UI مینیمال‌تر TERMINAL، صفحه ورود ادمین شیک‌تر، رفع سیستماتیک باگ/لگ، با حفظ امنیت/قابلیت‌ها/تم‌ها/RTL-LTR/تست‌ها. لینک آن در `AGENTS.md`، READMEها و رکوردها آمده. هنوز اجرا نشده و هیچ کد UI تغییر نکرده است.
- `README`ها، `docs/HOSTING.md`، `docs/CLOUD-HOSTING.fa.md`، `docs/INSTALLATION.md`، `docs/ACCEPTANCE-MATRIX.md`، `CHANGELOG.md`، `TASKS.md`، `ROADMAP.md` و `.project/*` به‌روز شدند. اعتبارسنجی: `git diff --check` و بررسی لینک/تصویر؛ فقط مستندات، بدون کد/اسکریپت/حساب/پرداخت/دیپلوی.


کوتاه و فارسی. قبل از هر تغییر، این فایل را بخوان.

## ساختار

- ریشه: سایت Free VPS Hunter (HTML/CSS/JS + Cloudflare Worker).
- `panel/`: پنل مدیریت TERMINAL (Node.js، مستقل، پورت 4100).
- `install.sh` و `scripts/test-install.sh`: نصب‌کننده یک‌دستوری VPS لینوکسی (systemd یا Docker) و تست‌های آن.
- `lib/`, `api/`, `sites/`: بک‌اند VPS Hunter.
- `scripts/`: بیلد و تست.
- `panel/lib/`, `panel/public/`, `panel/test/`: بک‌اند و فرانت TERMINAL.
- `panel/public/fonts/`: فونت‌های محلی (Vazirmatn، Space Grotesk، Space Mono — SIL OFL).
- `panel/preview/phase2/`: اسکرین‌شات‌های واقعی فاز ۲ (داده ساختگی محلی).

## نصب VPS با یک دستور (۲۰۲۶-۱۲-۲۵، محلی — push نشده)

- `install.sh` ریشه پروژه: اجرا با root، حالت خودکار اول systemd و اگر نبود Docker؛ گزینه `--mode systemd|docker`. در systemd نسخه ثابت Node.js 22.13.1 با بررسی SHA-256 و وابستگی‌های production از lockfile نصب می‌شوند، برنامه در `/opt/terminal-panel/app` و داده در `/var/lib/terminal-panel` (دسترسی 700، کاربر سرویس `terminal-panel`) قرار می‌گیرد و سرویس sandbox شده `terminal-panel.service` ساخته می‌شود. در Docker ایمیج `terminal-panel:local` ساخته و با ولوم `terminal-panel-data` روی `/data` اجرا می‌شود.
- اولین اجرا `/etc/terminal-panel/terminal-panel.env` را فقط برای root (600) با کلید اصلی تصادفی ۳۲ بایتی، `TERMINAL_SETUP_MODE=token` (یا `open` با `--setup-mode open`)، `TERMINAL_LOCAL_XRAY=1`، `TERMINAL_LOCAL_XRAY_AUTO=1` و هاست عمومی خودکار یا `--public-host` می‌سازد. رمز پیش‌فرض مدیر ساخته نمی‌شود، کلید اصلی چاپ نمی‌شود و فایروال تغییر نمی‌کند. اجرای دوباره تنظیمات و داده را حفظ می‌کند و تغییر حالت (systemd/Docker) رد می‌شود.
- تست محلی: `scripts/test-install.sh` (ریشه آزمایشی systemd، دسترسی‌ها/کلید، حفظ تنظیمات، هشدار نادیده‌گرفتن گزینه‌ها، خواندن پورت ویرایش‌شده env، اجرای برنامه و `/login.html` و setup status، جریان Docker با CLI تقلبی، استخراج آرشیو) پاس شد. نصب آزمایشی از آرشیو واقعی GitHub `main` با دانلود واقعی Node 22.13.1 و `npm ci` هم پاس شد. تشخیص خودکار IP عمومی پاس شد.
- تأییدنشده: اجرای واقعی سرویس systemd روی VPS، اجرای واقعی Docker (در این محیط Docker نیست) و لینک raw گیت‌هاب در زمان نوشتن (اکنون با PR #10 روی `main` فعال است). Railway و سرویس زنده `cooperative-adventure` دست نخورده‌اند.

## Oracle Cloud Always Free و حالت open (۲۰۲۶-۱۲-۲۷، محلی — historical؛ استک Oracle در ۲۰۲۶-۱۲-۲۷ حذف شد)

- `install.sh` گزینه `--setup-mode token|open` گرفت (پیش‌فرض `token` بیتغییر). حالت `open` فقط برای استقرار تازه خودکار است: اولین بازدیدکننده بدون کد راه‌اندازی مدیر را میسازد و بعد از ساختهشدن مدیر برای همیشه بسته میشود. اجرای دوباره mode موجود را حفظ میکند و گزینههای نادیدهگرفتهشده هشدار میدهند. تستهای `scripts/test-install.sh` برای حالت open و env/status برنامه توسعه داده شد و پاس شد.
- استک Terraform ریشه مخزن: `versions.tf`، `variables.tf`، `network.tf`، `compute.tf`، `outputs.tf` و `cloud-init.yaml` برای Oracle Resource Manager. یک ماشین Always Free `VM.Standard.E2.1.Micro` (اوبونتو ۲۴٫۰۴، دیسک ۵۰ گیگ، IP عمومی موقت) در home region میسازد، VCN/سابنت/فایروال ابری با پورتهای ۲۲ (قابل محدودکردن با `ssh_allowed_cidr`)، ۸۰، ۴۴۳ و ۲۴۴۴۳ میسازد، در میزبان iptables دائمی برای ۸۰/۴۴۳/۲۴۴۴۳ اضافه میکند، `install.sh --mode systemd --bind 127.0.0.1 --public-url https://IP --setup-mode open` را اجرا میکند، Caddy را از ریپوی رسمی Cloudsmith نصب میکند، Caddyfile با `default_sni` IP و گواهی مستقیم IP از Let's Encrypt (`profile shortlived`) و پروکسی به `127.0.0.1:4100` مینویسد، با `caddy validate` بررسی میکند و با curl روی loopback تا HTTP 200 صبر میکند. لاگ: `/var/log/terminal-panel-bootstrap.log`؛ نشانگر موفقیت: `/var/lib/terminal-panel-bootstrap/success`. اگر IP عوض شود، اجرای دوباره `/usr/local/sbin/terminal-panel-bootstrap.sh` فیلدهای IP در env را بهروز میکند.
- مستندات: بخش Oracle در `README.md` و `README.fa.md`، راهنمای کامل فارسی در `docs/CLOUD-HOSTING.fa.md` (تأیید کارت، home region، یک Availability Domain، ریسک آزادشدن در بی‌کاری ۷روزه، IP موقت، امنیت open setup)، `docs/HOSTING.md`، `docs/INSTALLATION.md`، `docs/CONFIGURATION.md`، `docs/TROUBLESHOOTING.md`، `docs/ACCEPTANCE-MATRIX.md`، `CHANGELOG.md`، `TASKS.md`، `ROADMAP.md` و `.project/*`. `.gitignore`/`.dockerignore` برای Terraform بهروز شد و اسکریپتهای آرشیو/verify فایلهای استک را شامل میشوند.
- تأییدشده محلی: `terraform fmt -check`، `terraform init -backend=false` و `terraform validate` با OCI provider 10.1.0؛ `caddy validate` نسخه 2.11.9 روی Caddyfile ساختهشده؛ پارس YAML و `bash -n` اسکریپت bootstrap؛ تست تابع بهروزرسانی IP؛ تستهای نصب و پنل.
- تأییدنشده: دیپلوی زنده روی حساب Oracle، اجرای واقعی cloud-init/Caddy/systemd روی OCI، صدور و تمدید گواهی مستقیم IP از Let's Encrypt و ترافیک VLESS روی OCI. (تاریخی: در زمان نوشتن `install.sh` روی `main` نبود؛ اکنون با PR #10 فعال است.)

## گزینه‌های بدون کارت برای میزبانی (۲۰۲۶-۱۲-۲۷، فقط مستندات — historical؛ همه در ۲۰۲۶-۱۲-۲۷ حذف شدند)

- درخواست مالک: گزینه‌های رایگان بدون کارت شبیه Railway که اعتبار بدهند؛ Oracle به‌خاطر نیاز به کارت کنار گذاشته شود.
- Selfhost.dev (گزینه اصلی): ۵ دلار اعتبار خوش‌آمدگویی بدون کارت (یک‌بار برای هر شخص، ممکن است منقضی شود، ۱۸+، منع چند حساب/استخراج ارز). سرور کوچک ۲ گیگی `cpx11` در اروپا حدود ۰٫۰۱۹۲ دلار در ساعت ≈ ۰٫۴۶ دلار در روز (حدود ۱۰ تا ۱۱ روز)، از GitHub با `Dockerfile` ریشه و پورت `4100`، آدرس HTTPS پلتفرم یا دامنه اختصاصی و پورت TCP عمومی (مثلاً `24443` میزبان→کانتینر). **محدودیت مهم:** در اپ GitHub تک‌کانتینری ولوم دائمی برای `/data` وجود ندارد؛ دیتابیس/کلید/کاربران/Xray/بکاپ با هر ساخت دوباره یا دیپلوی مجدد پاک می‌شود. پروژه تا حذف نشود ساعتی حساب می‌شود؛ حساب فقط‌اعتباری در موجودی صفر حذف می‌شود. مسیر Compose با ولوم به ایمیج عمومی از پیش ساخته‌شده نیاز دارد که هنوز منتشر نشده. وضعیت: `PARTIALLY_SUPPORTED`، بدون تست زنده.
- Natbox.io (تست یک‌ماهه بدون کارت): VPS واقعی root/SSH با ۲۵۶ مگ رم، ۰٫۵ هسته، ۳ گیگ دیسک، ۱۰۰ گیگ ترافیک ماهانه، ۵ پورت فورواردشده (اولی به SSH 22، بقیه با همان شماره داخل) و IPv6 `/80`، اروپا، بدون Docker، HTTPS با دامنه خودت (A+TXT) و Caddy، ظرفیت محدود با کد تلگرام. AUP فقط VPN شخصی خصوصی را مجاز می‌داند و VPN/پروکسی عمومی/باز را منع می‌کند. تمدید خودکار ندارد؛ ۲ روز بعد از پایان ماه متوقف و ۱۴ روز بعد حذف می‌شود. رم خیلی کم؛ فقط تست سبک؛ بدون تست زنده.
- Weeny Cloud (تست ۷روزه): بدون کارت ۷ روز تست کامل (رم ۴ گیگ) که بیدار است و پورت مستقیم TCP/UDP دارد؛ بعد رایگان همیشگی ۱ هسته/۱ گیگ/۱۰ گیگ دیسک دائمی/۵۰ گیگ خروجی که بعد از ۳۰ دقیقه بی‌کاری می‌خوابد و پورت مستقیم را می‌بندد (فقط پروکسی احراز‌هویت‌شده روی HTTPS/WebSocket اپ). AUP در تست/پلن پولی VPN/پروکسی شخصی احراز‌هویت‌شده را مجاز می‌داند. بدون تست زنده.
- Oracle همچنان تأیید کارت می‌خواهد و جزو بدون‌کارت نیست. KmerHosting پورت مستقیم TCP/REALITY ندارد و توصیه نمی‌شود. مستندات `README.md`، `README.fa.md`، `docs/HOSTING.md`، `docs/CLOUD-HOSTING.fa.md`، `docs/INSTALLATION.md`، `docs/ACCEPTANCE-MATRIX.md` و `.project/*` به‌روز شد. فقط مستندات؛ هیچ حساب، پرداخت، دیپلوی یا push انجام نشد.

## اجرا و تست

VPS Hunter:
```
npm start                 # localhost:3000
npm run build:sites       # بیلد Worker
node scripts/test-sites-worker.mjs
npm run load-test
```

TERMINAL:
```
cd panel && npm install
cd panel && node server.js   # localhost:4100
cd panel && npm test
```

## کارهای انجام‌شده

- VPS Hunter: جستجو، کش، rate limit، FA/EN، تم ترمینال.
- TERMINAL Stage 1-4: setup، login، SSH، Xray AUTO، PRO inbound.
- TERMINAL Stage B: کاربران VPN، حجم، انقضا، لینک اشتراک و enforcement.

## فاز ۱ — پایه و امنیت (DONE، شاخه محلی `dev/phase1-foundation`)

- حذف admin/admin پیش‌فرض؛ راه‌اندازی اولیه با کد setup و رمز دلخواه مالک.
- تشخیص ذخیره‌سازی در `/api/storage`؛ محافظت از master key.
- بکاپ محلی با `panel/scripts/backup.mjs` و ماژول `panel/lib/backup.js`.
- تست‌های storage و backup (در `npm test`).
- CI: `.github/workflows/terminal-panel-ci.yml`.

## فاز ۲ — UI/UX (DONE محلی، شاخه `dev/phase2-ui-ux`، push نشده)

- دیزاین‌سیستم در `panel/public/panel.css` با توکن‌های رنگ، فاصله، گردی، تایپوگرافی، سایه، انیمیشن و بریک‌پوینت. تم تیره (سبز/مشکی)، روشن (سبز/سفید) و پیش‌فرض سیستم؛ ذخیره در `localStorage` و بدون فلش تم اشتباه.
- چیدمان: تاپ‌بار، سایدبار جمع‌شونده در دسکتاپ (ذخیره وضعیت)، دراور موبایل با focus trap و Escape، breadcrumb، نشانگر صفحه فعال، منوی حساب، دکمه خروج، skip link.
- داشبورد فقط با داده واقعی: وضعیت سرورها، منابع میزبان، نمودار ترافیک، آمار کاربران، وضعیت ذخیره‌سازی، بکاپ و نسخه (`/api/meta`)، فعالیت‌های اخیر و هشدارها (از جمله هشدار admin/admin قدیمی). اگر داده نبود، حالت «در دسترس نیست» نمایش داده می‌شود.
- فرم‌ها: برچسب، نشانگر فیلد الزامی، نمایش/پنهان کردن رمز، autocomplete، `aria-invalid`، جلوگیری از ارسال تکراری، حالت بارگذاری.
- حذف select پروتکل جعلی (بک‌اند فقط VLESS + REALITY می‌سازد) و حذف `window.confirm` به نفع دیالوگ تأیید داخلی.
- Toast، اسکلتون بارگذاری، حالت خالی و حالت خطا با دکمه تلاش دوباره.
- ترجمه کامل `fa`/`en` در `panel/public/i18n.js`؛ جهت‌دهی RTL/LTR و مقادیر فنی LTR.
- فونت‌ها محلی شدند؛ لینک Google Fonts حذف و CSP سخت‌تر شد (`font-src 'self'`).
- `GET /api/meta` اضافه شد: نسخه، خلاصه بکاپ، پرچم admin ناامن. قراردادهای قبلی API تغییر نکردند.
- تست‌ها: `test/ui.test.js` (۱۲ تست Playwright)، `test/responsive.test.js` (۱۰ عرض × دو زبان × دو تم × صفحات)، `test/helpers/ui-fixture.js` (فیکسچر محلی ایزوله)، `scripts/screenshots.mjs` (۱۴ اسکرین‌شات واقعی).
- مستندات: TASKS.md (T-010 تا T-022 و جمع‌بندی بررسی تعامل‌ها)، ROADMAP، CHANGELOG، DEVELOPMENT، panel/README.

## نتایج تأییدشده در این محیط

- `npm test` با Chromium در دسترس: همه تست‌ها پاس (جزئیات در گزارش نهایی).
- بدون Chromium (مثل محیط بدون کتابخانه‌های سیستمی): تست‌های UI و responsive به‌صورت خودکار skip می‌شوند.
- کنتراست توکن‌های اصلی با محاسبه نسبت کنتراست بررسی شد (متن اصلی ≥ 16:1، متن کم‌رنگ ≥ 6:1، اکسنت روی سطح روشن ≈ 5:1، دکمه اصلی روی اکسنت ≈ 5:1).
- اسکرین‌شات‌ها با Chromium واقعی و فیکسچر محلی ساخته شدند و بازبینی چشمی شدند.

## فاز ۴ (دستورالعمل) — تکمیل برنامه، بسته‌بندی و مستندات (۲۰۲۶-۱۲-۲۴، محلی)

- اول از همه `.project/` را بخوان: MASTER-PLAN، PROJECT-STATE، NEXT-ACTION، TASK-QUEUE، KNOWN-ISSUES، DECISIONS، TEST-STATUS، RELEASE-CHECKLIST.
- لاگ‌ها (T-020): صفحه‌بندی (۲۵/۵۰/۱۰۰)، فیلتر دسته‌بندی و بازه تاریخ، pager. `GET /api/audit` سازگار مانده و `total/page/pageSize/totalPages/hasMore` اضافه شده است.
- بکاپ (T-022): `GET/POST /api/backups` و `POST /api/backups/:name/validate`؛ کارت «مدیریت بکاپ» در تنظیمات؛ اسکریپت بازگردانی محلی `panel/scripts/restore.mjs`. بازگردانی از وب عمداً وجود ندارد.
- بسته‌بندی: `compose.yaml`، Dockerfile با کاربر غیر‌root، مستندات `docs/` (نصب، داکر، تنظیمات، عیب‌یابی، بکاپ، بازگردانی، بازیابی، ارتقا، برگشت، هاستینگ، VPS Hunter، انتشار).
- وضعیت بکاپ خصوصی تغییر نکرده: ۷۸ از ۹۶ فایل تأییدشده؛ ۱۸ فایل بزرگ/باینری منتظر اقدام مالک است.
- تست‌های جدید: `panel/test/audit-backup.test.js`. در این محیط Docker و Chromium نیست؛ build داکر و تست‌های مرورگر تأییدنشده‌اند.

## فاز ۵ — QA، مرورگر واقعی، کاندید انتشار 0.1.0 (۲۰۲۶-۱۲-۲۴، محلی)

- تست کامل پنل با Chromium واقعی: ۵۱ تست، ۵۱ پاس، ۰ خطا، ۰ skip (`ui.test.js` ۱۴/۱۴، `responsive.test.js` پاس، تست‌های جدید صفحه‌بندی/بکاپ/درباره، `persistence-upgrade.test.js` ۳/۳).
- «ماندگاری داده پس از راه‌اندازی مجدد»، «بازگردانی/برگشت با کپی recovery» و «تشخیص ENV هاستینگ (PORT، Railway، Render، کوکی امن)» تست شد.
- VPS Hunter: گیت تلگرام حالا فوکوس را داخل دیالوگ می‌برد، صفحه پشت را inert/aria-hidden می‌کند و بعد از تأیید فوکوس را به دکمه جستجو برمی‌گرداند؛ چیپ‌ها aria-pressed اولیه دارند. CI-less UI test با Chromium: ۱۲/۱۲ چک پاس؛ Worker tests: ALL PASSED. `sites-dist/` بازسازی نشد.
- `docs/PWA-REVIEW.md` (بررسی PWA؛ پیاده‌سازی نشد)، `scripts/sync-private-backup.sh` (dry-run: ۱۳۵ فایل source-only + اسکن secret؛ PUSH=1 برای ارسال با اعتبارنامه گیت‌هاب).
- `VERSION` و `panel/package.json` = `0.1.0`؛ اسکیمای دیتابیس تغییری نکرد (۱ تا ۳)؛ CHANGELOG ورودی کاندید انتشار دارد.
- برای اجرای تست مرورگر در سندباکس بدون کتابخانه سیستمی، Chromium نصب شد و کتابخانه‌ها/فونت‌ها به `/tmp` استخراج شد (در مخزن نیست).

## فاز ۶ — آمادگی نهایی، آرشیو سورس، CI و راهنمای مالک (۲۰۲۶-۱۲-۲۴، محلی)

- آرشیوهای source-only ساخته و بررسی شدند: `exports/terminal-panel-source.zip` (۱۰۱ فایل) و `exports/vps-hunter-source.zip` (۳۲ فایل) با `MANIFEST.sha256` داخل، `.manifest.txt` و `SHA256SUMS.txt`. اسکریپت `scripts/build-source-archives.sh` آن‌ها را می‌سازد و در برابر secret/کلید/دیتابیس/آرشیو محافظت می‌کند. `exports/` در gitignore است و commit نمی‌شود. آپلود به مخزن خصوصی هنوز انجام نشده و بکاپ خارجی کامل نیست.
- نسخه‌ها: Free VPS Hunter در `package.json` و `package-lock.json` ریشه به `1.4.0` هم‌راستا شد (قبلاً ۱٫۳٫۱ و ۱٫۱٫۰ بود؛ changelog از قبل ۱٫۴٫۰ داشت). TERMINAL Panel روی `0.1.0` است. نسخه‌ها مستقل‌اند: `docs/VERSIONING.md`.
- بسته مستقل: `scripts/verify-standalone.sh` آرشیو پنل را در پوشه موقت باز کرد، `npm ci` از lockfile، ۵۱ تست از ۵۱ پاس (UI و responsive با Chromium)، دارایی‌های ثابت ۲۰۰، setup با ۲۰۱، خروج تمیز با SIGTERM، دسترسی پوشه داده 700 و `master.key` 600 و ماندگاری مالک بعد از ری‌استارت.
- CI: ورک‌فلو حالا مرحله‌های بک‌اند، مرورگر Chromium، responsive و job داکر (ساخت، کاربر غیرroot، compose، سلامت `/login.html`، ساخت مالک تستی، ری‌استارت و ماندگاری، پاک‌سازی) دارد؛ `workflow_dispatch` فعال است. Docker/CI هنوز UNVERIFIED است (`docs/CI.md`).
- در آن مرحله (قبل از T-041): مخزن نصب‌کننده خودکار یا نصب یک‌دستوری نداشت؛ حالا `install.sh` اضافه شده است.
- میزبانی ابری: هویت Lucity تأیید شد (`lucity.cloud`)؛ `docs/HOSTING.md` و راهنمای فارسی `docs/CLOUD-HOSTING.fa.md` به‌روز شد. هیچ حساب/خرید/deploy انجام نشد.
- مستندات جدید: `docs/ACCEPTANCE-MATRIX.md`، `docs/ANDROID-OWNER-GUIDE.fa.md`، `docs/CI.md`، `docs/VERSIONING.md`.
- commitهای محلی این مرحله: `59d8445`، `579ebf4`، `488a7af` و commit به‌روزرسانی حافظه.

## تأییدنشده / مانده

- تست روی VPS واقعی (Xray install/apply) انجام نشده (T-021).
- Docker build و GitHub Actions اجرا نشد (Docker موجود نیست؛ push نشده).
- هاستینگ زنده تست نشده؛ `docs/HOSTING.md` فقط مستند است.
- بکاپ خصوصی هنوز کامل نیست: ابزار GitHub فایل‌های بزرگ/باینری را نمی‌پذیرد؛ مالک باید از GitHub Web یا `PUSH=1 bash scripts/sync-private-backup.sh` استفاده کند.
- LICENSE انتخاب نشده و push عمومی / ساخت ریپوی `vps-hunter` منتظر تأیید مالک است.

## قوانین من (باید رعایت شود)

1. سایت VPS Hunter دست نخورد (root files، API، Worker، cache، rate limit).
2. تم سبز/مشکی هویت اصلی است؛ تم روشن و سیستم اضافه شده‌اند.
3. دو زبان FA و EN پشتیبانی شود.
4. نمای موبایل اولویت دارد (320 تا 1920).
5. قبل از تغییر بزرگ، تأیید بگیر.
6. کلید API و .env هرگز commit/push/zip نشود.
7. بدون تغییر backend قرارداد API؛ فقط endpointهای read-only اضافه شوند.
8. داده جعلی یا وضعیت موفق ساختگی نمایش نده.
