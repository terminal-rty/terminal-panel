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

## اعتبار رایگان بدون کارت: Selfhost.dev

[Selfhost.dev](https://console.selfhost.dev/) موقع ثبت‌نام **۵ دلار اعتبار خوش‌آمدگویی بدون کارت بانکی** می‌دهد. یک پروژه با کوچک‌ترین سرور ۲ گیگی در منطقه اروپا بساز (مثلاً `cpx11` با ۲ هسته، ۲ گیگ رم و ۴۰ گیگ دیسک، حدود ۰٫۰۱۹۲ دلار در ساعت ≈ ۰٫۴۶ دلار در روز؛ یعنی ۵ دلار حدود **۱۰ تا ۱۱ روز** دوام می‌آورد؛ قیمت و موجودی کنسول ملاک است). سپس یک اپ **GitHub repository** برای همین مخزن و شاخه `main` اضافه کن با این تنظیمات: Build pack روی `Dockerfile`، مسیر Dockerfile برابر `Dockerfile`، پورت کانتینر `4100` و این متغیرها **قبل از اولین دیپلوی**:

```
PORT=4100
TERMINAL_SECURE_COOKIES=1
TERMINAL_LOCAL_XRAY=1
TERMINAL_LOCAL_XRAY_PORT=24443
TERMINAL_LOCAL_XRAY_AUTO=1
TERMINAL_LOCAL_PUBLIC_HOST=<IP عمومی سرور پروژه>
TERMINAL_LOCAL_PUBLIC_PORT=24443
TERMINAL_SETUP_MODE=open
```

یک **پورت TCP عمومی** اضافه کن: پورت میزبان `24443` → پورت کانتینر `24443`، پروتکل TCP. Deploy کن، آدرس HTTPS پلتفرم را در `/login.html` باز کن و اگر حالت open است فوراً حساب مدیر را بساز. صبر کن تا **Local Node** و AUTO آماده شوند، بعد از **کاربران** لینک VLESS یا QR را کپی کن. دامنه اختصاصی اختیاری است: در **Settings → Networking** با رکورد TXT و CNAME/A که نشان می‌دهد اضافه کن.

**مهم:** استقرار تک‌کانتینری GitHub در Selfhost.dev **دیسک دائمی ندارد**؛ مسیر `/data` (دیتابیس SQLite، کلید اصلی، کاربران، باینری/کانفیگ Xray و بکاپ‌ها) با ساخت دوباره یا هر دیپلوی مجدد و تغییر متغیر/build پاک می‌شود. مسیر Compose با ولوم نام‌دار به ایمیج عمومی از پیش ساخته‌شده نیاز دارد و این مخزن هنوز ایمیج عمومی منتشر نکرده است. پس Selfhost.dev را حدود ۱۰ روز استفاده موقت/تستی بدان، نه ذخیره دائمی. پروژه تا وقتی وجود دارد ساعتی حساب می‌شود (حتی اگر برنامه متوقف باشد)؛ برای قطع هزینه کل پروژه را حذف کن. حساب‌هایی که فقط اعتبار هدیه دارند در موجودی صفر حذف می‌شوند؛ اعتبار یک‌بار به هر شخص داده می‌شود و ممکن است منقضی شود؛ سن ۱۸+ و منع چند حساب/استخراج ارز. این مسیر هنوز زنده تست نشده است. مراحل و هشدارهای کامل: [docs/HOSTING.md](docs/HOSTING.md) و [docs/CLOUD-HOSTING.fa.md](docs/CLOUD-HOSTING.fa.md).

## تست‌های رایگان دیگر بدون کارت: Natbox.io و Weeny Cloud

- **Natbox.io** — تست یک‌ماهه VPS رایگان بدون کارت (ظرفیت محدود با کد در [تلگرام](https://t.me/s/natboxio)): ۲۵۶ مگ رم، ۰٫۵ هسته اشتراکی، ۳ گیگ SSD، ۱۰۰ گیگ ترافیک ماهانه، ۵ پورت IPv4 فورواردشده (اولین پورت به SSH داخلی ۲۲ وصل است؛ بقیه با همان شماره داخل سرور می‌مانند)، IPv6 `/80` و root/SSH در اروپا. دامنه‌ات را در تب Domains با A + TXT اضافه کن و با Caddy پشت HTTPS ببر، بعد `install.sh --mode systemd` را با یکی از پورت‌های اضافه به‌عنوان `--xray-port` اجرا کن. در تست Docker نیست؛ VPN شخصی خصوصی مجاز است ولی VPN/پروکسی عمومی یا باز ممنوع است. تمدید خودکار ندارد: ۲ روز بعد از پایان ماه متوقف و ۱۴ روز بعد حذف می‌شود. ۲۵۶ مگ رم خیلی کم است؛ فقط برای تست سبک. زنده تست نشده؛ دستورهای کامل در [docs/HOSTING.md](docs/HOSTING.md) و [docs/CLOUD-HOSTING.fa.md](docs/CLOUD-HOSTING.fa.md).
- **Weeny Cloud** — بدون کارت: ۷ روز تست کامل (رم ۴ گیگ) و بعد رایگان همیشگی ۱ هسته / ۱ گیگ رم / ۱۰ گیگ دیسک دائمی / ۵۰ گیگ خروجی ماهانه با root و SSH و آدرس HTTPS. در تست سرور بیدار می‌ماند و پورت مستقیم TCP/UDP قابل بازکردن است؛ در پلن رایگان بعد از ۳۰ دقیقه بی‌کاری می‌خوابد و پورت مستقیم TCP بسته می‌شود (فقط پروکسی احراز‌هویت‌شده از طریق HTTPS/WebSocket اپ مجاز است). AUP در تست و پلن پولی VPN/پروکسی شخصی احراز‌هویت‌شده را مجاز می‌داند. پلن رایگان برای Local Node همیشه‌روشن مناسب نیست و این سرویس هم با این پنل زنده تست نشده است؛ مستندات خودشان: <https://weeny.cloud/recipes/xray>.

## گزینه رایگان و ۲۴ساعته: Oracle Cloud Always Free

**توجه: Oracle برای ثبت‌نام تأیید کارت بانکی می‌خواهد و جزو گزینه‌های بدون کارت نیست؛ اگر کارت نداری از Selfhost.dev یا Natbox.io بالا استفاده کن.**

[![Deploy to Oracle Cloud](https://oci-resourcemanager-plugin.plugins.oci.oraclecloud.com/latest/deploy-to-oracle-cloud.svg)](https://cloud.oracle.com/resourcemanager/stacks/create?zipUrl=https%3A%2F%2Fgithub.com%2Fterminal-rty%2Fterminal-panel%2Farchive%2Frefs%2Fheads%2Fmain.zip)

اگر می‌خواهی پنل روی یک ماشین مجازی رایگان که نمی‌خوابد اجرا شود، از استک Terraform ریشه مخزن با
Oracle Cloud Resource Manager استفاده کن. این استک یک ماشین Always Free از نوع AMD Micro (رم ۱ گیگ،
اوبونتو ۲۴٫۰۴، دیسک ۵۰ گیگ، IP عمومی) می‌سازد و روی آن پنل، گره محلی Xray روی TCP `24443`، فایروال
میزبان و Caddy با گواهی HTTPS مستقیم Let's Encrypt برای IP را نصب می‌کند.

1. وارد Oracle Cloud شو (حساب Always Free؛ موقع ثبت‌نام تأیید کارت بانکی لازم است) و دکمه بالا را
   در **home region** حسابت باز کن.
2. مقدارهای `tenancy_ocid`، `compartment_ocid` و `region` خودکار پر می‌شوند. اختیاری: کلید عمومی SSH
   را وارد کن و `ssh_allowed_cidr` را به IP خودت محدود کن. مرحله‌ها را رد کن و **Apply** را بزن.
3. حدود ۳ تا ۵ دقیقه صبر کن، بعد خروجی `panel_url` (`https://PUBLIC_IP/login.html`) را باز کن و
   بلافاصله حساب مدیر را بساز. صبر کن تا **Local Node** و **AUTO** آماده شوند و از صفحه **کاربران**
   لینک VLESS یا QR را کپی کن.

Oracle Always Free فقط در home region رایگان است و ممکن است ظرفیت AMD Micro موقتاً در دسترس نباشد.
Oracle می‌تواند ماشین‌های Always Free را اگر ۷ روز بی‌کار بمانند (میانگین CPU و شبکه کمتر از ۲۰٪)
آزاد کند و شرایط پلن رایگان ممکن است عوض شود. استک Oracle به‌صورت محلی با `terraform validate` و
اعتبارسنجی Caddy بررسی شده، اما روی حساب واقعی Oracle اجرا نشده و صدور گواهی Let's Encrypt برای IP
هم زنده تست نشده است. این استک هم `install.sh` را از شاخه `main` دانلود می‌کند، پس بعد از ادغام
نصب‌کننده در `main` قابل استفاده است. محدودیت‌های کامل و راهنمای قدم‌به‌قدم فارسی در
[راهنمای میزبانی فارسی](docs/CLOUD-HOSTING.fa.md) و [سازگاری میزبانی](docs/HOSTING.md) آمده است.

## ویژگی‌ها

- طراحی موبایل‌اول با تم تیره سبز/مشکی، تم روشن سبز/سفید و حالت پیش‌فرض سیستم.
- فارسی (راست‌به‌چپ) و انگلیسی (چپ‌به‌راست) با فونت‌های محلی وزیرمتن، Space Grotesk و Space Mono.
- راه‌اندازی اولیه امن با کد یک‌بارمصرف و رمز دلخواه مالک؛ حالت راه‌اندازی باز اختیاری برای دیپلوی
  تازه یک‌کلیکی. بدون حساب پیش‌فرض admin/admin.
- مدیریت سرورها، تست اتصال SSH، نصب خودکار Xray و اینباندهای VLESS + REALITY در حالت AUTO و PRO.
- گره محلی Xray روی خود هاست پنل (استک Oracle Cloud، قالب یک‌کلیکی Railway، Selfhost.dev، VPS تست بدون کارت یا `install.sh`/Docker) بدون SSH و systemd.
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
- [میزبانی](docs/HOSTING.md) · [میزبانی ابری (فارسی)](docs/CLOUD-HOSTING.fa.md) · [نسخه‌ها](docs/VERSIONING.md) · [ماتریس پذیرش](docs/ACCEPTANCE-MATRIX.md) · [جزئیات پنل](panel/README.md)

## نسخه و نصب

نسخه TERMINAL Panel برابر `0.1.0` است (`VERSION` و `panel/package.json`). Free VPS Hunter در ریشه پروژه محصول جداست و نسخه مستقل `1.4.0` دارد. برای VPS از دستور `install.sh` بالا استفاده کن؛ روش‌های محلی Node/Docker، استک Oracle Cloud، مسیر ابری یک‌کلیکی Railway، Selfhost.dev و تست‌های بدون کارت Natbox.io/Weeny Cloud جایگزین‌های آن هستند.

## محدودیت‌ها

- اسکریپت نصب VPS (`install.sh`، حالا با `--setup-mode token|open` و پیش‌فرض `token`) با تست‌های محلی و پوشه آزمایشی بررسی شده است؛ اجرای واقعی روی VPS و مسیر Docker آن هنوز در این محیط تأیید نشده است (`scripts/test-install.sh`).
- گره محلی Xray و جریان کامل قالب یک‌کلیکی Railway به‌صورت زنده روی Railway تأیید شده‌اند؛ نصب و اعمال
  Xray روی VPS واقعی از طریق SSH فقط با شبیه‌ساز محلی تست شده است.
- استک Oracle Cloud Always Free (`*.tf` و `cloud-init.yaml`) فقط محلی بررسی شده است (`terraform validate`، اعتبارسنجی Caddy و بررسی YAML/اسکریپت)؛ روی حساب واقعی Oracle اجرا نشده و صدور/تمدید گواهی Let's Encrypt برای IP هم زنده تست نشده است.
- ساخت ایمیج و اجرای داکر در GitHub Actions CI و یک دیپلوی Railway تأیید شده‌اند؛ Docker روی سیستم
  محلی محیط توسعه نصب نیست.
- Render و Lucity و Fly.io فقط مستند شده‌اند و روی سرویس واقعی تست نشده‌اند.
- Selfhost.dev، Natbox.io و Weeny Cloud فقط از روی مستندات و قوانین رسمی بررسی شده‌اند؛ هیچ حساب یا دیپلوی زنده‌ای برای آن‌ها ساخته نشد. استقرار تک‌کانتینری Selfhost.dev دیسک دائمی `/data` ندارد و با ساخت دوباره/دیپلوی مجدد داده پاک می‌شود.
- بازگردانی بکاپ از داخل وب انجام نمی‌شود؛ اسکریپت `panel/scripts/restore.mjs` با پنل متوقف‌شده استفاده می‌شود.

## مجوز

کد پروژه تحت مجوز MIT است (`LICENSE`). فونت‌های محلی تحت SIL OFL 1.1 هستند و شرایط خودشان را دارند (به `panel/public/fonts/README.md` نگاه کن).
