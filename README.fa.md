# TERMINAL Panel

پنل مدیریت مستقل VPS و VPN. رابط وب با Node.js، SQLite و جاوااسکریپت ساده (بدون فریمورک).

## ویژگی‌ها

- طراحی موبایل‌اول با تم تیره سبز/مشکی، تم روشن سبز/سفید و حالت پیش‌فرض سیستم.
- فارسی (راست‌به‌چپ) و انگلیسی (چپ‌به‌راست) با فونت‌های محلی وزیرمتن، Space Grotesk و Space Mono.
- راه‌اندازی اولیه امن با کد یک‌بارمصرف و رمز دلخواه مالک؛ بدون حساب پیش‌فرض admin/admin.
- مدیریت سرورها، تست اتصال SSH، نصب خودکار Xray و اینباندهای VLESS + REALITY در حالت AUTO و PRO.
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

نسخه TERMINAL Panel برابر `0.1.0` است (`VERSION` و `panel/package.json`). Free VPS Hunter در ریشه پروژه محصول جداست و نسخه مستقل `1.4.0` دارد. این پروژه نصب‌کننده خودکار یا نصب یک‌دستوری ندارد؛ روش‌های پشتیبانی‌شده در `docs/INSTALLATION.md` آمده است.

## محدودیت‌ها

- نصب و اعمال Xray فقط با شبیه‌ساز محلی تست شده و روی VPS واقعی تأیید نشده است.
- ساخت ایمیج داکر در محیط توسعه اولیه اجرا نشد؛ قبل از استفاده واقعی `docker build` را اجرا کن.
- بازگردانی بکاپ از داخل وب انجام نمی‌شود؛ اسکریپت `panel/scripts/restore.mjs` با پنل متوقف‌شده استفاده می‌شود.

## مجوز

کد پروژه تحت مجوز MIT است (`LICENSE`). فونت‌های محلی تحت SIL OFL 1.1 هستند و شرایط خودشان را دارند (به `panel/public/fonts/README.md` نگاه کن).
