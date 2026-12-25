/**
 * Free VPS Hunter — built-in starter list.
 *
 * This list is loaded in two places:
 *   1. The browser (as a plain <script>), so the page is never empty.
 *   2. The serverless function (with require), so it can merge live search
 *      results with these well-known providers.
 *
 * Provider names, links, domains, flags and structure stay the same.
 * Text fields are provided in both Persian (summary, label) and English
 * (summaryEn, labelEn) so the language toggle can switch the whole page.
 */
(function (root, factory) {
  var list = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = list; // Node / serverless function
  } else {
    root.STARTER_PROVIDERS = list; // Browser
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return [
    {
      name: "Oracle Cloud",
      url: "https://www.oracle.com/cloud/free/",
      domain: "oracle.com",
      summary:
        "پلن همیشه رایگان با حداکثر ۴ هسته Arm Ampere A1، ۲۴ گیگ رم و ۲۰۰ گیگ فضای ذخیره‌سازی، به‌همراه ۲ ماشین مجازی کوچک AMD. کارت بانکی فقط برای تأیید هویت استفاده می‌شود.",
      summaryEn:
        "Always-free plan with up to 4 Arm Ampere A1 cores, 24GB RAM and 200GB storage, plus 2 small AMD VMs. A credit card is only used for identity verification.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: true, trialOnly: false, underOneDollar: true },
      badges: [
        { label: "همیشه رایگان", labelEn: "Free Forever", tone: "violet" },
        { label: "۲۴ گیگ رم", labelEn: "24GB RAM", tone: "blue" },
        { label: "۴ هسته پردازنده", labelEn: "4 CPU Cores", tone: "blue" },
        { label: "۲۰۰ گیگ دیسک", labelEn: "200GB Disk", tone: "blue" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "Google Cloud",
      url: "https://cloud.google.com/free",
      domain: "google.com",
      summary:
        "پلن همیشه رایگان با ماشین مجازی e2-micro، ۱ گیگ رم و ۳۰ گیگ دیسک، به‌همراه ۳۰۰ دلار اعتبار رایگان برای ۹۰ روز، مخصوص حساب‌های جدید.",
      summaryEn:
        "Always-free e2-micro VM with 1GB RAM and 30GB disk, plus $300 free credit for 90 days for new accounts.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: true, trialOnly: false, underOneDollar: true },
      badges: [
        { label: "همیشه رایگان", labelEn: "Free Forever", tone: "violet" },
        { label: "۱ گیگ رم", labelEn: "1GB RAM", tone: "blue" },
        { label: "۳۰۰ دلار اعتبار", labelEn: "$300 Credits", tone: "cyan" },
        { label: "۹۰ روز", labelEn: "90 Days", tone: "amber" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "AWS Free Tier",
      url: "https://aws.amazon.com/free/",
      domain: "amazon.com",
      summary:
        "پلن رایگان با ۷۵۰ ساعت در ماه برای سرورهای t2.micro یا t3.micro (۱ گیگ رم) به مدت ۱۲ ماه، به‌همراه اعتبار اولیه برای حساب‌های جدید.",
      summaryEn:
        "Free tier with 750 hours/month of t2.micro or t3.micro (1GB RAM) for 12 months, plus starter credits for new accounts.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۱۲ ماه", labelEn: "12 Months", tone: "amber" },
        { label: "۱ گیگ رم", labelEn: "1GB RAM", tone: "blue" },
        { label: "۷۵۰ ساعت در ماه", labelEn: "750h/Month", tone: "blue" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "Microsoft Azure",
      url: "https://azure.microsoft.com/free/",
      domain: "azure.microsoft.com",
      summary:
        "۲۰۰ دلار اعتبار رایگان برای ۳۰ روز، ۱۲ ماه سرویس‌های رایگان پرطرفدار و بیش از ۵۵ سرویس همیشه رایگان برای حساب‌های جدید.",
      summaryEn:
        "$200 free credit for 30 days, 12 months of popular free services, and 55+ always-free services for new accounts.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۲۰۰ دلار اعتبار", labelEn: "$200 Credits", tone: "cyan" },
        { label: "۳۰ روز", labelEn: "30 Days", tone: "amber" },
        { label: "۱۲ ماه رایگان", labelEn: "12 Months Free", tone: "blue" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "DigitalOcean",
      url: "https://www.digitalocean.com/",
      domain: "digitalocean.com",
      summary:
        "۲۰۰ دلار اعتبار رایگان برای ۶۰ روز، مخصوص حساب‌های جدید. بعد از تمام شدن اعتبار، کوچک‌ترین سرور (Droplet) حدود ۴ دلار در ماه هزینه دارد.",
      summaryEn:
        "$200 free credit for 60 days for new accounts. After credit runs out, the smallest Droplet costs about $4/month.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۲۰۰ دلار اعتبار", labelEn: "$200 Credits", tone: "cyan" },
        { label: "۶۰ روز", labelEn: "60 Days", tone: "amber" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" },
        { label: "از ۴ دلار در ماه", labelEn: "From $4/mo", tone: "slate" }
      ],
      source: "starter"
    },
    {
      name: "Vultr",
      url: "https://www.vultr.com/",
      domain: "vultr.com",
      summary:
        "اعتبار رایگان (معمولاً ۲۵۰ تا ۳۰۰ دلار) برای ۳۰ روز، مخصوص حساب‌های جدید. پلن‌های کوچک سرور ابری از حدود ۲٫۵۰ دلار در ماه شروع می‌شوند.",
      summaryEn:
        "Free credit (usually $250-$300) for 30 days for new accounts. Small cloud plans start around $2.50/month.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۳۰۰ دلار اعتبار", labelEn: "$300 Credits", tone: "cyan" },
        { label: "۳۰ روز", labelEn: "30 Days", tone: "amber" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" },
        { label: "از ۲٫۵۰ دلار در ماه", labelEn: "From $2.50/mo", tone: "slate" }
      ],
      source: "starter"
    },
    {
      name: "Akamai Cloud (Linode)",
      url: "https://www.linode.com/",
      domain: "linode.com",
      summary:
        "۱۰۰ دلار اعتبار رایگان برای ۶۰ روز، مخصوص حساب‌های جدید. کوچک‌ترین پلن اشتراکی (۱ گیگ رم) حدود ۵ دلار در ماه هزینه دارد.",
      summaryEn:
        "$100 free credit for 60 days for new accounts. The smallest shared plan (1GB RAM) costs about $5/month.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۱۰۰ دلار اعتبار", labelEn: "$100 Credits", tone: "cyan" },
        { label: "۶۰ روز", labelEn: "60 Days", tone: "amber" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" },
        { label: "پلن‌های ۱ گیگ رم", labelEn: "1GB RAM Plans", tone: "blue" }
      ],
      source: "starter"
    },
    {
      name: "Alibaba Cloud",
      url: "https://www.alibabacloud.com/free",
      domain: "alibabacloud.com",
      summary:
        "تست رایگان برای کاربران جدید: سرورهای ECS با ۱ هسته و ۱ گیگ رم، رایگان برای ۱ تا ۳ ماه. شرایط و قوانین کارت بانکی به منطقه شما بستگی دارد.",
      summaryEn:
        "Free trial for new users: ECS servers with 1 core and 1GB RAM, free for 1-3 months. Card requirements depend on your region.",
      creditCard: "unknown",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۱ گیگ رم", labelEn: "1GB RAM", tone: "blue" },
        { label: "۱ هسته مجازی", labelEn: "1 vCPU", tone: "blue" },
        { label: "۱ تا ۳ ماه", labelEn: "1-3 Months", tone: "amber" },
        { label: "شرایط را در منطقه خود بررسی کن", labelEn: "Check Region", tone: "slate" }
      ],
      source: "starter"
    },
    {
      name: "Kamatera",
      url: "https://www.kamatera.com/",
      domain: "kamatera.com",
      summary:
        "۱۰۰ دلار اعتبار رایگان برای ۳۰ روز، مخصوص حساب‌های جدید. سرورهای ابری قابل تنظیم از ۱ هسته و ۱ گیگ رم.",
      summaryEn:
        "$100 free credit for 30 days for new accounts. Configurable cloud servers from 1 vCPU and 1GB RAM.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "۱۰۰ دلار اعتبار", labelEn: "$100 Credits", tone: "cyan" },
        { label: "۳۰ روز", labelEn: "30 Days", tone: "amber" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "Hetzner Cloud",
      url: "https://www.hetzner.com/cloud",
      domain: "hetzner.com",
      summary:
        "سرورهای ابری ارزان با قیمت از حدود ۳٫۲۹ یورو در ماه. اعتبار اولیه برای حساب‌های جدید ممکن است ارائه شود.",
      summaryEn:
        "Low-cost cloud servers starting around €3.29/month. Initial credit may be offered for new accounts.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: false, underOneDollar: true },
      badges: [
        { label: "ارزان", labelEn: "Cheap", tone: "cyan" },
        { label: "از ۳٫۲۹ یورو در ماه", labelEn: "From €3.29/mo", tone: "slate" },
        { label: "نیاز به کارت بانکی", labelEn: "Card Required", tone: "red" }
      ],
      source: "starter"
    },
    {
      name: "IBM Cloud",
      url: "https://www.ibm.com/cloud/free",
      domain: "ibm.com",
      summary:
        "پلن Lite با سرویس‌های رایگان و بدون نیاز به کارت بانکی. اعتبار رایگان برای حساب‌های جدید ممکن است ارائه شود.",
      summaryEn:
        "Lite plan with free services and no credit card required. Free credit may be offered for new accounts.",
      creditCard: "none",
      flags: { noCreditCard: true, freeForever: true, trialOnly: false, underOneDollar: true },
      badges: [
        { label: "بدون کارت بانکی", labelEn: "No Credit Card", tone: "green" },
        { label: "همیشه رایگان", labelEn: "Free Forever", tone: "violet" },
        { label: "پلن رایگان", labelEn: "Free Tier", tone: "blue" }
      ],
      source: "starter"
    },
    {
      name: "OVHcloud",
      url: "https://www.ovhcloud.com/en/public-cloud/",
      domain: "ovhcloud.com",
      summary:
        "اعتبار رایگان برای حساب‌های جدید روی سرویس‌های ابری عمومی. شرایط به منطقه شما بستگی دارد.",
      summaryEn:
        "Free credit for new accounts on public cloud services. Terms depend on your region.",
      creditCard: "required",
      flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
      badges: [
        { label: "تست رایگان", labelEn: "Free Trial", tone: "blue" },
        { label: "اعتبار رایگان", labelEn: "Free Credit", tone: "cyan" },
        { label: "شرایط را در منطقه خود بررسی کن", labelEn: "Check Region", tone: "slate" }
      ],
      source: "starter"
    }
  ];
});
