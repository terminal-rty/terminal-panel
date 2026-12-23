# HANDOFF — پروژه TERMINAL + Free VPS Hunter

کوتاه و فارسی. قبل از هر تغییر، این فایل را بخوان.

## ساختار

- ریشه: سایت Free VPS Hunter (HTML/CSS/JS + Cloudflare Worker).
- `panel/`: پنل مدیریت TERMINAL (Node.js، مستقل، پورت 4100).
- `lib/`, `api/`, `sites/`: بک‌اند VPS Hunter.
- `scripts/`: بیلد و تست.
- `panel/lib/`, `panel/public/`, `panel/test/`: بک‌اند و فرانت TERMINAL.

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
cd panel && node --test test/*.test.js
```

## کارهای انجام‌شده

- VPS Hunter: جستجو، کش، rate limit، FA/EN، تم ترمینال.
- TERMINAL Stage 1-4: setup، login، SSH، Xray AUTO، PRO inbound.
- TERMINAL UI: سایدبار ساده، پسورد/نام‌کاربری، داشبورد، gaugeها، FA/EN، موبایل.
- باگ‌های UI پنل: overlap منوی موبایل، ترجمه‌های EN، مرکز gauge، تراز AUTO (commit 30f1e18).

## کارهای مانده (مرحله B تا D)

- مرحله B-D پنل TERMINAL (UI و قابلیت‌های بعدی) هنوز انجام نشده.
- تست روی VPS واقعی (Xray install/apply) انجام نشده.
- بررسی بیشتر موبایل و مرورگرهای مختلف.

## باگ‌ها و تست‌نشده

- تست UI فقط با Playwright (mock)؛ تست دستی روی VPS واقعی نشده.
- برخی رشته‌های EN ممکن است جا مانده باشند.
- .wrangler state محلی (غیر production).

## تغییرات فاز ۱ (محلی، commit نشده به public)

- شاخه محلی: dev/phase1-foundation.
- بدون admin/admin پیش‌فرض؛ راه‌اندازی اولیه با کد setup.
- تشخیص ذخیره‌سازی در /api/storage.
- بکاپ محلی: panel/scripts/backup.mjs.
- CI: .github/workflows/terminal-panel-ci.yml.

## قوانین من (باید رعایت شود)

1. سایت VPS Hunter دست نخورد (root files، API، Worker، cache، rate limit).
2. تم سبز/مشکی glassmorphism حفظ شود.
3. دو زبان FA و EN پشتیبانی شود.
4. نمای موبایل کار کند.
5. قبل از تغییر بزرگ، تأیید بگیر.
6. کلید API و .env هرگز commit/push/zip نشود.
7. بدون تغییر backend قرارداد API.
"