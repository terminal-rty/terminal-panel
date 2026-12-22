var __vpsEnv = { SEARCH_DEADLINE_MS: "12000", TAVILY_TIMEOUT_MS: "10000" };
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// lib/config.js
var require_config = __commonJS({
  "lib/config.js"(exports, module) {
    "use strict";
    function intEnv(name, fallback) {
      const value = Number(__vpsEnv[name]);
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
    }
    var QUERIES = [
      "free VPS no credit card cloud server",
      "always free cloud compute virtual machine free tier",
      "free VPS hosting trial cloud server",
      "free cloud credits virtual machine new account",
      "free virtual server limited time offer cloud provider",
      "free cloud server no card verification requirements",
      "\u0633\u0631\u0648\u0631 \u0645\u062C\u0627\u0632\u06CC \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u062F\u0648\u0646 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC \u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646",
      "\u0645\u0627\u0634\u06CC\u0646 \u0645\u062C\u0627\u0632\u06CC \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0633\u0631\u0648\u06CC\u0633 \u0627\u0628\u0631\u06CC \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646",
      "free VPS compute instance student trial",
      "free virtual machine cloud hosting new provider",
      "free cloud VM sign up credits trial",
      "free server hosting virtual machine free tier",
      "cheap VPS under $1 monthly cloud server",
      "free VPS 1GB RAM trial",
      "free cloud server always free compute",
      "free VPS 24 hours trial",
      "free virtual server free trial no credit card",
      "free cloud compute instance hosting",
      "VPS \u0631\u0627\u06CC\u06AF\u0627\u0646 \u062A\u0633\u062A \u0633\u0631\u0648\u0631 \u0645\u062C\u0627\u0632\u06CC \u0627\u0628\u0631\u06CC",
      "\u0633\u0631\u0648\u0631 \u0627\u0628\u0631\u06CC \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0645\u0627\u0634\u06CC\u0646 \u0645\u062C\u0627\u0632\u06CC \u0628\u062F\u0648\u0646 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC",
      "free VPS 2GB RAM",
      "free VPS 4GB RAM trial",
      "free VPS 1 vCPU trial",
      "free VPS ARM free tier",
      "free VPS Oracle cloud always free",
      "free VPS Google cloud free tier",
      "free VPS AWS free tier",
      "free VPS Azure free account",
      "free VPS DigitalOcean credit",
      "free VPS Vultr credit",
      "free VPS Linode credit",
      "free VPS Hetzner trial",
      "free VPS Kamatera credit",
      "free VPS Alibaba cloud trial",
      "free VPS IBM cloud free tier",
      "free VPS OVHcloud trial",
      "free VPS Fly.io free allowance",
      "free VPS Render free tier",
      "free VPS Railway trial credit",
      "free VPS Koyeb free tier",
      "free VPS always free plan",
      "free VPS signup credit",
      "free VPS new account credit",
      "free VPS monthly credit",
      "free VPS short trial server"
    ];
    var config2 = {
      queries: QUERIES,
      // Batching: each refresh runs only a small batch (rotated), to save credits.
      batchSize: intEnv("SEARCH_BATCH_SIZE", 8),
      creditCap: intEnv("SEARCH_CREDIT_CAP", 900),
      creditsPerQuery: 2,
      // Web search (Tavily)
      tavilyEndpoint: __vpsEnv.TAVILY_ENDPOINT || "https://api.tavily.com/search",
      tavilyTimeoutMs: intEnv("TAVILY_TIMEOUT_MS", 1e4),
      // timeout for one request
      searchDeadlineMs: intEnv("SEARCH_DEADLINE_MS", 12e3),
      // timeout for the whole search
      maxResultsPerQuery: intEnv("MAX_RESULTS_PER_QUERY", 20),
      maxLiveProviders: intEnv("MAX_LIVE_PROVIDERS", 500),
      // Result cache (server memory)
      cacheTtlMs: intEnv("SEARCH_CACHE_TTL_MS", 30 * 60 * 1e3),
      // 30 minutes
      cacheMaxEntries: intEnv("SEARCH_CACHE_MAX_ENTRIES", 20),
      // Rate limit per IP address
      rateLimitMax: intEnv("RATE_LIMIT_MAX", 10),
      rateLimitWindowMs: intEnv("RATE_LIMIT_WINDOW_MS", 60 * 1e3)
      // 1 minute
    };
    module.exports = config2;
  }
});

// lib/rate-limit.js
var require_rate_limit = __commonJS({
  "lib/rate-limit.js"(exports, module) {
    "use strict";
    var RateLimiter = class {
      constructor({ windowMs, max, maxKeys = 1e4 }) {
        this.windowMs = windowMs;
        this.max = max;
        this.maxKeys = maxKeys;
        this.map = /* @__PURE__ */ new Map();
      }
      /**
       * Count one request for this key.
       * Returns { allowed, limit, remaining, retryAfterSec }.
       */
      check(key) {
        const now = Date.now();
        let entry = this.map.get(key);
        if (!entry || entry.resetAt <= now) {
          entry = { count: 0, resetAt: now + this.windowMs };
          this.map.set(key, entry);
        }
        entry.count += 1;
        this.prune(now);
        const allowed = entry.count <= this.max;
        return {
          allowed,
          limit: this.max,
          remaining: Math.max(0, this.max - entry.count),
          retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1e3))
        };
      }
      /** Keep memory small: remove expired keys when the map gets big. */
      prune(now) {
        if (this.map.size <= this.maxKeys) return;
        for (const [key, entry] of this.map) {
          if (entry.resetAt <= now) this.map.delete(key);
        }
        while (this.map.size > this.maxKeys) {
          const oldest = this.map.keys().next().value;
          this.map.delete(oldest);
        }
      }
      clear() {
        this.map.clear();
      }
    };
    module.exports = { RateLimiter };
  }
});

// starters.js
var require_starters = __commonJS({
  "starters.js"(exports, module) {
    (function(root, factory) {
      var list = factory();
      if (typeof module === "object" && module.exports) {
        module.exports = list;
      } else {
        root.STARTER_PROVIDERS = list;
      }
    })(typeof globalThis !== "undefined" ? globalThis : exports, function() {
      return [
        {
          name: "Oracle Cloud",
          url: "https://www.oracle.com/cloud/free/",
          domain: "oracle.com",
          summary: "\u067E\u0644\u0646 \u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0627 \u062D\u062F\u0627\u06A9\u062B\u0631 \u06F4 \u0647\u0633\u062A\u0647 Arm Ampere A1\u060C \u06F2\u06F4 \u06AF\u06CC\u06AF \u0631\u0645 \u0648 \u06F2\u06F0\u06F0 \u06AF\u06CC\u06AF \u0641\u0636\u0627\u06CC \u0630\u062E\u06CC\u0631\u0647\u200C\u0633\u0627\u0632\u06CC\u060C \u0628\u0647\u200C\u0647\u0645\u0631\u0627\u0647 \u06F2 \u0645\u0627\u0634\u06CC\u0646 \u0645\u062C\u0627\u0632\u06CC \u06A9\u0648\u0686\u06A9 AMD. \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC \u0641\u0642\u0637 \u0628\u0631\u0627\u06CC \u062A\u0623\u06CC\u06CC\u062F \u0647\u0648\u06CC\u062A \u0627\u0633\u062A\u0641\u0627\u062F\u0647 \u0645\u06CC\u200C\u0634\u0648\u062F.",
          summaryEn: "Always-free plan with up to 4 Arm Ampere A1 cores, 24GB RAM and 200GB storage, plus 2 small AMD VMs. A credit card is only used for identity verification.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: true, trialOnly: false, underOneDollar: true },
          badges: [
            { label: "\u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Forever", tone: "violet" },
            { label: "\u06F2\u06F4 \u06AF\u06CC\u06AF \u0631\u0645", labelEn: "24GB RAM", tone: "blue" },
            { label: "\u06F4 \u0647\u0633\u062A\u0647 \u067E\u0631\u062F\u0627\u0632\u0646\u062F\u0647", labelEn: "4 CPU Cores", tone: "blue" },
            { label: "\u06F2\u06F0\u06F0 \u06AF\u06CC\u06AF \u062F\u06CC\u0633\u06A9", labelEn: "200GB Disk", tone: "blue" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "Google Cloud",
          url: "https://cloud.google.com/free",
          domain: "google.com",
          summary: "\u067E\u0644\u0646 \u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0627 \u0645\u0627\u0634\u06CC\u0646 \u0645\u062C\u0627\u0632\u06CC e2-micro\u060C \u06F1 \u06AF\u06CC\u06AF \u0631\u0645 \u0648 \u06F3\u06F0 \u06AF\u06CC\u06AF \u062F\u06CC\u0633\u06A9\u060C \u0628\u0647\u200C\u0647\u0645\u0631\u0627\u0647 \u06F3\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F9\u06F0 \u0631\u0648\u0632\u060C \u0645\u062E\u0635\u0648\u0635 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F.",
          summaryEn: "Always-free e2-micro VM with 1GB RAM and 30GB disk, plus $300 free credit for 90 days for new accounts.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: true, trialOnly: false, underOneDollar: true },
          badges: [
            { label: "\u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Forever", tone: "violet" },
            { label: "\u06F1 \u06AF\u06CC\u06AF \u0631\u0645", labelEn: "1GB RAM", tone: "blue" },
            { label: "\u06F3\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$300 Credits", tone: "cyan" },
            { label: "\u06F9\u06F0 \u0631\u0648\u0632", labelEn: "90 Days", tone: "amber" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "AWS Free Tier",
          url: "https://aws.amazon.com/free/",
          domain: "amazon.com",
          summary: "\u067E\u0644\u0646 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0627 \u06F7\u06F5\u06F0 \u0633\u0627\u0639\u062A \u062F\u0631 \u0645\u0627\u0647 \u0628\u0631\u0627\u06CC \u0633\u0631\u0648\u0631\u0647\u0627\u06CC t2.micro \u06CC\u0627 t3.micro (\u06F1 \u06AF\u06CC\u06AF \u0631\u0645) \u0628\u0647 \u0645\u062F\u062A \u06F1\u06F2 \u0645\u0627\u0647\u060C \u0628\u0647\u200C\u0647\u0645\u0631\u0627\u0647 \u0627\u0639\u062A\u0628\u0627\u0631 \u0627\u0648\u0644\u06CC\u0647 \u0628\u0631\u0627\u06CC \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F.",
          summaryEn: "Free tier with 750 hours/month of t2.micro or t3.micro (1GB RAM) for 12 months, plus starter credits for new accounts.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F1\u06F2 \u0645\u0627\u0647", labelEn: "12 Months", tone: "amber" },
            { label: "\u06F1 \u06AF\u06CC\u06AF \u0631\u0645", labelEn: "1GB RAM", tone: "blue" },
            { label: "\u06F7\u06F5\u06F0 \u0633\u0627\u0639\u062A \u062F\u0631 \u0645\u0627\u0647", labelEn: "750h/Month", tone: "blue" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "Microsoft Azure",
          url: "https://azure.microsoft.com/free/",
          domain: "azure.microsoft.com",
          summary: "\u06F2\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F3\u06F0 \u0631\u0648\u0632\u060C \u06F1\u06F2 \u0645\u0627\u0647 \u0633\u0631\u0648\u06CC\u0633\u200C\u0647\u0627\u06CC \u0631\u0627\u06CC\u06AF\u0627\u0646 \u067E\u0631\u0637\u0631\u0641\u062F\u0627\u0631 \u0648 \u0628\u06CC\u0634 \u0627\u0632 \u06F5\u06F5 \u0633\u0631\u0648\u06CC\u0633 \u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F.",
          summaryEn: "$200 free credit for 30 days, 12 months of popular free services, and 55+ always-free services for new accounts.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F2\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$200 Credits", tone: "cyan" },
            { label: "\u06F3\u06F0 \u0631\u0648\u0632", labelEn: "30 Days", tone: "amber" },
            { label: "\u06F1\u06F2 \u0645\u0627\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "12 Months Free", tone: "blue" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "DigitalOcean",
          url: "https://www.digitalocean.com/",
          domain: "digitalocean.com",
          summary: "\u06F2\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F6\u06F0 \u0631\u0648\u0632\u060C \u0645\u062E\u0635\u0648\u0635 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F. \u0628\u0639\u062F \u0627\u0632 \u062A\u0645\u0627\u0645 \u0634\u062F\u0646 \u0627\u0639\u062A\u0628\u0627\u0631\u060C \u06A9\u0648\u0686\u06A9\u200C\u062A\u0631\u06CC\u0646 \u0633\u0631\u0648\u0631 (Droplet) \u062D\u062F\u0648\u062F \u06F4 \u062F\u0644\u0627\u0631 \u062F\u0631 \u0645\u0627\u0647 \u0647\u0632\u06CC\u0646\u0647 \u062F\u0627\u0631\u062F.",
          summaryEn: "$200 free credit for 60 days for new accounts. After credit runs out, the smallest Droplet costs about $4/month.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F2\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$200 Credits", tone: "cyan" },
            { label: "\u06F6\u06F0 \u0631\u0648\u0632", labelEn: "60 Days", tone: "amber" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" },
            { label: "\u0627\u0632 \u06F4 \u062F\u0644\u0627\u0631 \u062F\u0631 \u0645\u0627\u0647", labelEn: "From $4/mo", tone: "slate" }
          ],
          source: "starter"
        },
        {
          name: "Vultr",
          url: "https://www.vultr.com/",
          domain: "vultr.com",
          summary: "\u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 (\u0645\u0639\u0645\u0648\u0644\u0627\u064B \u06F2\u06F5\u06F0 \u062A\u0627 \u06F3\u06F0\u06F0 \u062F\u0644\u0627\u0631) \u0628\u0631\u0627\u06CC \u06F3\u06F0 \u0631\u0648\u0632\u060C \u0645\u062E\u0635\u0648\u0635 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F. \u067E\u0644\u0646\u200C\u0647\u0627\u06CC \u06A9\u0648\u0686\u06A9 \u0633\u0631\u0648\u0631 \u0627\u0628\u0631\u06CC \u0627\u0632 \u062D\u062F\u0648\u062F \u06F2\u066B\u06F5\u06F0 \u062F\u0644\u0627\u0631 \u062F\u0631 \u0645\u0627\u0647 \u0634\u0631\u0648\u0639 \u0645\u06CC\u200C\u0634\u0648\u0646\u062F.",
          summaryEn: "Free credit (usually $250-$300) for 30 days for new accounts. Small cloud plans start around $2.50/month.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F3\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$300 Credits", tone: "cyan" },
            { label: "\u06F3\u06F0 \u0631\u0648\u0632", labelEn: "30 Days", tone: "amber" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" },
            { label: "\u0627\u0632 \u06F2\u066B\u06F5\u06F0 \u062F\u0644\u0627\u0631 \u062F\u0631 \u0645\u0627\u0647", labelEn: "From $2.50/mo", tone: "slate" }
          ],
          source: "starter"
        },
        {
          name: "Akamai Cloud (Linode)",
          url: "https://www.linode.com/",
          domain: "linode.com",
          summary: "\u06F1\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F6\u06F0 \u0631\u0648\u0632\u060C \u0645\u062E\u0635\u0648\u0635 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F. \u06A9\u0648\u0686\u06A9\u200C\u062A\u0631\u06CC\u0646 \u067E\u0644\u0646 \u0627\u0634\u062A\u0631\u0627\u06A9\u06CC (\u06F1 \u06AF\u06CC\u06AF \u0631\u0645) \u062D\u062F\u0648\u062F \u06F5 \u062F\u0644\u0627\u0631 \u062F\u0631 \u0645\u0627\u0647 \u0647\u0632\u06CC\u0646\u0647 \u062F\u0627\u0631\u062F.",
          summaryEn: "$100 free credit for 60 days for new accounts. The smallest shared plan (1GB RAM) costs about $5/month.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F1\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$100 Credits", tone: "cyan" },
            { label: "\u06F6\u06F0 \u0631\u0648\u0632", labelEn: "60 Days", tone: "amber" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" },
            { label: "\u067E\u0644\u0646\u200C\u0647\u0627\u06CC \u06F1 \u06AF\u06CC\u06AF \u0631\u0645", labelEn: "1GB RAM Plans", tone: "blue" }
          ],
          source: "starter"
        },
        {
          name: "Alibaba Cloud",
          url: "https://www.alibabacloud.com/free",
          domain: "alibabacloud.com",
          summary: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06A9\u0627\u0631\u0628\u0631\u0627\u0646 \u062C\u062F\u06CC\u062F: \u0633\u0631\u0648\u0631\u0647\u0627\u06CC ECS \u0628\u0627 \u06F1 \u0647\u0633\u062A\u0647 \u0648 \u06F1 \u06AF\u06CC\u06AF \u0631\u0645\u060C \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F1 \u062A\u0627 \u06F3 \u0645\u0627\u0647. \u0634\u0631\u0627\u06CC\u0637 \u0648 \u0642\u0648\u0627\u0646\u06CC\u0646 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC \u0628\u0647 \u0645\u0646\u0637\u0642\u0647 \u0634\u0645\u0627 \u0628\u0633\u062A\u06AF\u06CC \u062F\u0627\u0631\u062F.",
          summaryEn: "Free trial for new users: ECS servers with 1 core and 1GB RAM, free for 1-3 months. Card requirements depend on your region.",
          creditCard: "unknown",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F1 \u06AF\u06CC\u06AF \u0631\u0645", labelEn: "1GB RAM", tone: "blue" },
            { label: "\u06F1 \u0647\u0633\u062A\u0647 \u0645\u062C\u0627\u0632\u06CC", labelEn: "1 vCPU", tone: "blue" },
            { label: "\u06F1 \u062A\u0627 \u06F3 \u0645\u0627\u0647", labelEn: "1-3 Months", tone: "amber" },
            { label: "\u0634\u0631\u0627\u06CC\u0637 \u0631\u0627 \u062F\u0631 \u0645\u0646\u0637\u0642\u0647 \u062E\u0648\u062F \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646", labelEn: "Check Region", tone: "slate" }
          ],
          source: "starter"
        },
        {
          name: "Kamatera",
          url: "https://www.kamatera.com/",
          domain: "kamatera.com",
          summary: "\u06F1\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u06F3\u06F0 \u0631\u0648\u0632\u060C \u0645\u062E\u0635\u0648\u0635 \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F. \u0633\u0631\u0648\u0631\u0647\u0627\u06CC \u0627\u0628\u0631\u06CC \u0642\u0627\u0628\u0644 \u062A\u0646\u0638\u06CC\u0645 \u0627\u0632 \u06F1 \u0647\u0633\u062A\u0647 \u0648 \u06F1 \u06AF\u06CC\u06AF \u0631\u0645.",
          summaryEn: "$100 free credit for 30 days for new accounts. Configurable cloud servers from 1 vCPU and 1GB RAM.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u06F1\u06F0\u06F0 \u062F\u0644\u0627\u0631 \u0627\u0639\u062A\u0628\u0627\u0631", labelEn: "$100 Credits", tone: "cyan" },
            { label: "\u06F3\u06F0 \u0631\u0648\u0632", labelEn: "30 Days", tone: "amber" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "Hetzner Cloud",
          url: "https://www.hetzner.com/cloud",
          domain: "hetzner.com",
          summary: "\u0633\u0631\u0648\u0631\u0647\u0627\u06CC \u0627\u0628\u0631\u06CC \u0627\u0631\u0632\u0627\u0646 \u0628\u0627 \u0642\u06CC\u0645\u062A \u0627\u0632 \u062D\u062F\u0648\u062F \u06F3\u066B\u06F2\u06F9 \u06CC\u0648\u0631\u0648 \u062F\u0631 \u0645\u0627\u0647. \u0627\u0639\u062A\u0628\u0627\u0631 \u0627\u0648\u0644\u06CC\u0647 \u0628\u0631\u0627\u06CC \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0627\u0631\u0627\u0626\u0647 \u0634\u0648\u062F.",
          summaryEn: "Low-cost cloud servers starting around \u20AC3.29/month. Initial credit may be offered for new accounts.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: false, underOneDollar: true },
          badges: [
            { label: "\u0627\u0631\u0632\u0627\u0646", labelEn: "Cheap", tone: "cyan" },
            { label: "\u0627\u0632 \u06F3\u066B\u06F2\u06F9 \u06CC\u0648\u0631\u0648 \u062F\u0631 \u0645\u0627\u0647", labelEn: "From \u20AC3.29/mo", tone: "slate" },
            { label: "\u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "Card Required", tone: "red" }
          ],
          source: "starter"
        },
        {
          name: "IBM Cloud",
          url: "https://www.ibm.com/cloud/free",
          domain: "ibm.com",
          summary: "\u067E\u0644\u0646 Lite \u0628\u0627 \u0633\u0631\u0648\u06CC\u0633\u200C\u0647\u0627\u06CC \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0648 \u0628\u062F\u0648\u0646 \u0646\u06CC\u0627\u0632 \u0628\u0647 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC. \u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F \u0645\u0645\u06A9\u0646 \u0627\u0633\u062A \u0627\u0631\u0627\u0626\u0647 \u0634\u0648\u062F.",
          summaryEn: "Lite plan with free services and no credit card required. Free credit may be offered for new accounts.",
          creditCard: "none",
          flags: { noCreditCard: true, freeForever: true, trialOnly: false, underOneDollar: true },
          badges: [
            { label: "\u0628\u062F\u0648\u0646 \u06A9\u0627\u0631\u062A \u0628\u0627\u0646\u06A9\u06CC", labelEn: "No Credit Card", tone: "green" },
            { label: "\u0647\u0645\u06CC\u0634\u0647 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Forever", tone: "violet" },
            { label: "\u067E\u0644\u0646 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Tier", tone: "blue" }
          ],
          source: "starter"
        },
        {
          name: "OVHcloud",
          url: "https://www.ovhcloud.com/en/public-cloud/",
          domain: "ovhcloud.com",
          summary: "\u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646 \u0628\u0631\u0627\u06CC \u062D\u0633\u0627\u0628\u200C\u0647\u0627\u06CC \u062C\u062F\u06CC\u062F \u0631\u0648\u06CC \u0633\u0631\u0648\u06CC\u0633\u200C\u0647\u0627\u06CC \u0627\u0628\u0631\u06CC \u0639\u0645\u0648\u0645\u06CC. \u0634\u0631\u0627\u06CC\u0637 \u0628\u0647 \u0645\u0646\u0637\u0642\u0647 \u0634\u0645\u0627 \u0628\u0633\u062A\u06AF\u06CC \u062F\u0627\u0631\u062F.",
          summaryEn: "Free credit for new accounts on public cloud services. Terms depend on your region.",
          creditCard: "required",
          flags: { noCreditCard: false, freeForever: false, trialOnly: true, underOneDollar: true },
          badges: [
            { label: "\u062A\u0633\u062A \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Trial", tone: "blue" },
            { label: "\u0627\u0639\u062A\u0628\u0627\u0631 \u0631\u0627\u06CC\u06AF\u0627\u0646", labelEn: "Free Credit", tone: "cyan" },
            { label: "\u0634\u0631\u0627\u06CC\u0637 \u0631\u0627 \u062F\u0631 \u0645\u0646\u0637\u0642\u0647 \u062E\u0648\u062F \u0628\u0631\u0631\u0633\u06CC \u06A9\u0646", labelEn: "Check Region", tone: "slate" }
          ],
          source: "starter"
        }
      ];
    });
  }
});

// lib/cache.js
var require_cache = __commonJS({
  "lib/cache.js"(exports, module) {
    "use strict";
    var TtlCache = class {
      constructor({ ttlMs, maxEntries = 20 }) {
        this.ttlMs = ttlMs;
        this.maxEntries = maxEntries;
        this.map = /* @__PURE__ */ new Map();
      }
      /**
       * Returns { value, fresh } or null when the key is unknown.
       * Old (expired) entries are kept, so the caller can use them as a fallback.
       */
      get(key) {
        const entry = this.map.get(key);
        if (!entry) return null;
        return { value: entry.value, fresh: entry.expiresAt > Date.now() };
      }
      /** Save a value. The entry is fresh for ttlMs milliseconds. */
      set(key, value) {
        this.prune();
        this.map.delete(key);
        this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
      }
      /** Drop expired entries, then the oldest ones if the cache is too big. */
      prune() {
        const now = Date.now();
        for (const [key, entry] of this.map) {
          if (entry.expiresAt <= now) this.map.delete(key);
        }
        while (this.map.size >= this.maxEntries) {
          const oldest = this.map.keys().next().value;
          this.map.delete(oldest);
        }
      }
      clear() {
        this.map.clear();
      }
    };
    var SingleFlight = class {
      constructor() {
        this.running = /* @__PURE__ */ new Map();
      }
      /** Is a job with this key running right now? */
      has(key) {
        return this.running.has(key);
      }
      /**
       * Run fn(key) once. Everyone who calls run(key) while it is running gets
       * the same promise. The key is removed when the job finishes (pass or fail).
       */
      run(key, fn) {
        if (this.running.has(key)) return this.running.get(key);
        const promise = Promise.resolve().then(fn).finally(() => {
          if (this.running.get(key) === promise) this.running.delete(key);
        });
        this.running.set(key, promise);
        return promise;
      }
    };
    module.exports = { TtlCache, SingleFlight };
  }
});

// lib/tavily.js
var require_tavily = __commonJS({
  "lib/tavily.js"(exports, module) {
    "use strict";
    function shortError(err) {
      if (err && err.name === "AbortError") return "timeout";
      return String(err && err.message || err || "unknown error").slice(0, 140);
    }
    async function searchTavily(query, apiKey, cfg) {
      const controller = new AbortController();
      const timeoutMs = Math.min(cfg.tavilyTimeoutMs, cfg.searchDeadlineMs);
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(cfg.tavilyEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            api_key: apiKey,
            query,
            topic: "general",
            search_depth: "advanced",
            max_results: cfg.maxResultsPerQuery,
            include_answer: false,
            include_raw_content: false
          }),
          signal: controller.signal
        });
        if (!res.ok) {
          throw new Error(`Tavily HTTP ${res.status}`);
        }
        const data = await res.json();
        return Array.isArray(data.results) ? data.results : [];
      } finally {
        clearTimeout(timer);
      }
    }
    async function searchAll(queries, apiKey, cfg) {
      const slots = new Array(queries.length).fill(null);
      const tasks = queries.map(
        (query, i) => searchTavily(query, apiKey, cfg).then(
          (value) => {
            slots[i] = { ok: true, value };
          },
          (reason) => {
            slots[i] = { ok: false, reason };
          }
        )
      );
      let deadlineTimer;
      const deadline = new Promise((resolve) => {
        deadlineTimer = setTimeout(resolve, cfg.searchDeadlineMs);
      });
      await Promise.race([Promise.all(tasks), deadline]);
      clearTimeout(deadlineTimer);
      const raw = [];
      const errors = [];
      slots.forEach((slot, i) => {
        if (!slot) errors.push(`${queries[i]}: deadline reached`);
        else if (slot.ok) raw.push(...slot.value);
        else errors.push(`${queries[i]}: ${shortError(slot.reason)}`);
      });
      return { raw, errors };
    }
    module.exports = { searchTavily, searchAll, shortError };
  }
});

// lib/providers.js
var require_providers = __commonJS({
  "lib/providers.js"(exports, module) {
    "use strict";
    var config2 = require_config();
    var BLOCKED_HOSTS = [
      "reddit.com",
      "youtube.com",
      "youtu.be",
      "quora.com",
      "facebook.com",
      "instagram.com",
      "pinterest.com",
      "tiktok.com",
      "twitter.com",
      "x.com",
      "linkedin.com",
      "wikipedia.org",
      "medium.com",
      "stackoverflow.com",
      "serverfault.com",
      "trustpilot.com",
      "g2.com",
      "play.google.com",
      "apps.apple.com",
      "github.com",
      "discord.com",
      "t.me",
      "telegram.me",
      "dev.to",
      "hashnode.com",
      "techradar.com",
      "pcmag.com",
      "tomshardware.com",
      "geeksforgeeks.org",
      "w3schools.com",
      "digitaltrends.com",
      "cnet.com",
      "forbes.com",
      "businessinsider.com",
      "zapier.com",
      "alternativeto.net"
    ];
    var TWO_PART_TLDS = /* @__PURE__ */ new Set([
      "co.uk",
      "org.uk",
      "ac.uk",
      "com.au",
      "net.au",
      "co.in",
      "com.br",
      "com.cn",
      "com.tw",
      "co.jp",
      "com.sg",
      "co.za",
      "com.tr",
      "com.mx",
      "co.id",
      "com.hk",
      "com.my",
      "co.kr",
      "com.ar",
      "com.co"
    ]);
    var HOST_NAME_OVERRIDES = {
      aws: "AWS",
      ibm: "IBM",
      gcp: "Google Cloud",
      digitalocean: "DigitalOcean",
      linode: "Linode",
      vultr: "Vultr",
      hetzner: "Hetzner",
      ovh: "OVHcloud",
      ionos: "IONOS",
      kamatera: "Kamatera"
    };
    var GENERIC_NAME_WORDS = /\b(free|vps|vpses|cloud|server|servers|hosting|host|trial|credit|credits|cheap|best|top|list|guide|review|reviews|deal|deals|no|without|card|vs|compare)\b/i;
    function hostOf(url) {
      try {
        return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
      } catch {
        return "";
      }
    }
    function cleanUrl(raw) {
      try {
        const u = new URL(String(raw));
        if (u.protocol !== "http:" && u.protocol !== "https:") return "";
        return u.origin + u.pathname.replace(/\/+$/, "");
      } catch {
        return "";
      }
    }
    function rootDomain(host) {
      const parts = host.split(".").filter(Boolean);
      if (parts.length <= 2) return parts.join(".");
      const lastTwo = parts.slice(-2).join(".");
      if (TWO_PART_TLDS.has(lastTwo)) return parts.slice(-3).join(".");
      return lastTwo;
    }
    function isBlocked(host) {
      return BLOCKED_HOSTS.some((b) => host === b || host.endsWith("." + b));
    }
    function formatMoney(n) {
      return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    }
    function nameFromHost(host) {
      const root = rootDomain(host);
      const label = (root.split(".")[0] || "").toLowerCase();
      if (HOST_NAME_OVERRIDES[label]) return HOST_NAME_OVERRIDES[label];
      const pretty = label.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
      return pretty || "Unknown";
    }
    function providerName(title, host) {
      const first = String(title || "").split(/\s+[-–—|:]\s+/)[0].replace(/\([^)]*\)/g, "").trim();
      const looksLikeName = first.length >= 2 && first.length <= 26 && /[A-Za-z]/.test(first) && !GENERIC_NAME_WORDS.test(first) && !/https?:|www\.|\.(com|io|net|org|co)\b/i.test(first);
      return looksLikeName ? first : nameFromHost(host);
    }
    function makeSummary(content) {
      const s = String(content || "").replace(/\s+/g, " ").replace(/^[\s\-–—•|:]+/, "").trim();
      if (s.length <= 200) return s;
      const cut = s.slice(0, 200);
      const lastSpace = cut.lastIndexOf(" ");
      return cut.slice(0, lastSpace > 140 ? lastSpace : 200).trim() + "\u2026";
    }
    function pickTimeLabel(t) {
      const hours = [...t.matchAll(/\b(\d{1,3})\s*(?:-|\s)?\s*(?:hours?|hrs?)\b/gi)].map((m) => +m[1]).filter((n) => n >= 1 && n <= 72);
      if (hours.length) return hours[0] === 1 ? "1 Hour" : `${hours[0]} Hours`;
      const days = [...t.matchAll(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:days?)\b/gi)].map((m) => +m[1]).filter((n) => n >= 1 && n <= 60);
      if (days.length) return days[0] === 1 ? "1 Day" : `${days[0]} Days`;
      const months = [...t.matchAll(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:months?|mo)\b/gi)].map((m) => +m[1]).filter((n) => n >= 1 && n <= 36);
      if (months.length) return months[0] === 1 ? "1 Month" : `${months[0]} Months`;
      return "";
    }
    function extractFeatures(text) {
      const t = ` ${String(text || "").replace(/\s+/g, " ")} `;
      const badges = [];
      let creditCard = "unknown";
      if (/\b(?:no|without)\s+(?:a\s+)?(?:credit\s+|debit\s+)?card\b|\bno\s+cc\b/i.test(t)) {
        creditCard = "none";
      } else if (/\bcredit\s+card\s+(?:is\s+)?required\b|\brequires?\s+(?:a\s+)?(?:credit|debit)\s+card\b|\b(?:credit|debit)\s+card\s+(?:is\s+)?(?:needed|mandatory)\b|\bcard\s+required\b/i.test(t)) {
        creditCard = "required";
      }
      const freeForever = /\b(?:always[\s-]?free|free\s+forever|forever[\s-]?free|permanently\s+free|free\s+for\s+life|no\s+time\s+limit)\b/i.test(t);
      const creditMatch = t.match(/\$\s?(\d{2,4})\b[^.!?]{0,30}?\bcredits?\b/i);
      const freeCredits = /\bfree\s+credits?\b/i.test(t);
      const hasTrial = /\bfree\s+trial\b|\btrial\b/i.test(t);
      const timeLabel = pickTimeLabel(t);
      const ramMatch = t.match(/\b(\d+(?:\.\d+)?)\s*(GB|MB)\s*(?:of\s+)?(?:RAM|memory)\b/i) || t.match(/\b(?:RAM|memory)\s*:?\s*(\d+(?:\.\d+)?)\s*(GB|MB)\b/i);
      const ramLabel = ramMatch ? `${ramMatch[1]}${ramMatch[2].toUpperCase()} RAM` : "";
      const cpuMatch = t.match(/\b(\d{1,2})\s*(?:x\s*)?(?:vCPU|vCPUs|CPU|cores?)\b/i);
      const cpuLabel = cpuMatch && +cpuMatch[1] >= 1 && +cpuMatch[1] <= 64 ? `${cpuMatch[1]} vCPU` : "";
      const diskMatch = t.match(/\b(\d+(?:\.\d+)?)\s*(GB|TB)\s*(?:of\s+)?(?:SSD|NVMe|disk|storage|space)\b/i);
      const diskLabel = diskMatch ? `${diskMatch[1]}${diskMatch[2].toUpperCase()} Disk` : "";
      const prices = [...t.matchAll(/\$\s?(\d+(?:\.\d+)?)/g)].map((m) => parseFloat(m[1])).filter(Number.isFinite);
      const cheap = prices.filter((n) => n > 0 && n <= 1).sort((a, b) => a - b)[0];
      const priceLabel = cheap != null ? `$${formatMoney(cheap)}` : "";
      if (creditCard === "none") badges.push({ label: "No Credit Card", tone: "green" });
      else if (creditCard === "required") badges.push({ label: "Card Required", tone: "red" });
      if (freeForever) badges.push({ label: "Free Forever", tone: "violet" });
      if (hasTrial && !freeForever) badges.push({ label: "Free Trial", tone: "blue" });
      if (timeLabel) badges.push({ label: timeLabel, tone: "amber" });
      if (creditMatch) badges.push({ label: `$${creditMatch[1]} Credits`, tone: "cyan" });
      else if (freeCredits) badges.push({ label: "Free Credits", tone: "cyan" });
      if (ramLabel) badges.push({ label: ramLabel, tone: "blue" });
      if (cpuLabel) badges.push({ label: cpuLabel, tone: "blue" });
      if (diskLabel) badges.push({ label: diskLabel, tone: "blue" });
      if (priceLabel) badges.push({ label: priceLabel, tone: "cyan" });
      const underOneDollar = cheap != null || prices.includes(0) || freeForever || hasTrial || /\bfree\b/i.test(t);
      return {
        creditCard,
        badges: badges.slice(0, 6),
        flags: {
          noCreditCard: creditCard === "none",
          freeForever,
          trialOnly: hasTrial && !freeForever,
          underOneDollar
        }
      };
    }
    var LISTICLE_RE = /\b(top\s*\d+|\d+\s*best|best\s+\d+|best\s+free\s+vps|best\s+vps|comparison|vs\.?\s|review\s+of|roundup|alternatives\s+to)\b/i;
    function isRelevant(title, content) {
      const t = `${title} ${content}`;
      if (LISTICLE_RE.test(String(title || ""))) return false;
      const hostingWord = /\b(vps|vpses|server|servers|cloud|hosting|host|instance|instances|virtual\s+machine|vm|droplet|compute)\b|سرور|ماشین\s+مجازی|رایانش\s+ابری/i.test(t);
      const dealWord = /\b(free|trial|credit|credits|free\s+tier|\$\s?\d|no\s+cost|cheap)\b|رایگان|اعتبار|آزمایشی/i.test(t);
      return hostingWord && dealWord && content.length >= 20;
    }
    function toProvider(result) {
      const url = cleanUrl(result && result.url);
      if (!url) return null;
      const host = hostOf(url);
      if (!host || isBlocked(host)) return null;
      const title = String(result.title || "").trim();
      const content = String(result.content || "").replace(/\s+/g, " ").trim();
      if (!isRelevant(title, content)) return null;
      const features = extractFeatures(`${title} ${content}`);
      const quality = qualityScore(features);
      return {
        name: providerName(title, host),
        url,
        domain: rootDomain(host),
        summary: makeSummary(content),
        creditCard: features.creditCard,
        flags: features.flags,
        badges: features.badges,
        source: "web",
        verified: false,
        quality,
        lastChecked: null
        // Search snippets are not an independent verification.
      };
    }
    function qualityScore(features) {
      let s = 0;
      if (features.creditCard === "none") s += 30;
      if (features.flags && features.flags.freeForever) s += 25;
      if (features.flags && features.flags.trialOnly) s += 10;
      if (features.flags && features.flags.underOneDollar) s += 10;
      if (features.flags && features.flags.noCreditCard) s += 10;
      s += (features.badges ? features.badges.length : 0) * 5;
      return Math.min(100, s);
    }
    function keyOfName(name) {
      return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    }
    function mergeProviders(list) {
      const kept = [];
      const index = /* @__PURE__ */ new Map();
      for (const p of list) {
        const keys = [rootDomain(hostOf(p.url) || p.domain || ""), keyOfName(p.name)].filter((k) => k && k.length > 1);
        let existing = null;
        for (const k of keys) {
          if (index.has(k)) {
            existing = index.get(k);
            break;
          }
        }
        if (!existing) {
          const copy = {
            ...p,
            flags: { ...p.flags },
            badges: p.badges.map((b) => ({ ...b })),
            verified: p.verified === true,
            quality: Number(p.quality) || 0,
            lastChecked: p.lastChecked || null
          };
          kept.push(copy);
          keys.forEach((k) => index.set(k, copy));
          continue;
        }
        for (const b of p.badges) {
          if (existing.badges.length < 6 && !existing.badges.some((x) => x.label === b.label)) {
            existing.badges.push({ ...b });
          }
        }
        if ((p.summary || "").length > (existing.summary || "").length + 20) existing.summary = p.summary;
        if (existing.creditCard === "unknown" && p.creditCard !== "unknown") existing.creditCard = p.creditCard;
        existing.verified = existing.verified || p.verified === true;
        existing.quality = Math.max(existing.quality || 0, Number(p.quality) || 0);
        if (!existing.lastChecked || p.lastChecked && p.lastChecked > existing.lastChecked) existing.lastChecked = p.lastChecked;
        existing.flags.noCreditCard = existing.flags.noCreditCard || p.flags.noCreditCard;
        const forever = existing.flags.freeForever || p.flags.freeForever;
        existing.flags.freeForever = forever;
        existing.flags.trialOnly = (existing.flags.trialOnly || p.flags.trialOnly) && !forever;
        existing.flags.underOneDollar = existing.flags.underOneDollar || p.flags.underOneDollar;
        keys.forEach((k) => {
          if (!index.has(k)) index.set(k, existing);
        });
      }
      return kept;
    }
    function cloneProviders(list) {
      return list.map((p) => ({
        ...p,
        flags: { ...p.flags },
        badges: p.badges.map((b) => ({ ...b })),
        verified: p.verified === true,
        quality: Number(p.quality) || 0,
        lastChecked: p.lastChecked || null
      }));
    }
    function combine(starterList, liveList) {
      const starters = cloneProviders(starterList);
      const byKey = /* @__PURE__ */ new Map();
      for (const p of starters) {
        byKey.set(rootDomain(hostOf(p.url) || p.domain || ""), p);
        byKey.set(keyOfName(p.name), p);
      }
      const extras = [];
      for (const p of liveList) {
        const hit = byKey.get(rootDomain(hostOf(p.url) || p.domain || "")) || byKey.get(keyOfName(p.name));
        if (hit) {
          for (const b of p.badges) {
            if (hit.badges.length < 6 && !hit.badges.some((x) => x.label === b.label)) hit.badges.push({ ...b });
          }
          if (hit.creditCard === "unknown" && p.creditCard !== "unknown") hit.creditCard = p.creditCard;
          hit.flags.noCreditCard = hit.flags.noCreditCard || p.flags.noCreditCard;
          hit.flags.underOneDollar = hit.flags.underOneDollar || p.flags.underOneDollar;
        } else {
          extras.push(p);
        }
      }
      for (const p of starters) {
        p.verified = false;
        p.lastChecked = null;
        if (!p.quality) p.quality = 100;
        if (p.lastChecked === void 0) p.lastChecked = null;
      }
      for (const p of extras) {
        p.verified = false;
        p.lastChecked = null;
        if (!p.quality) p.quality = 0;
      }
      const all = [...mergeProviders(extras).slice(0, config2.maxLiveProviders), ...starters];
      const score = (p) => (p.flags.noCreditCard ? 2 : 0) + (p.flags.freeForever ? 2 : 0) + (p.source === "web" ? 1 : 0) + (Number(p.quality) || 0) / 100;
      return all.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
    }
    function buildProviders(starterList, rawResults) {
      const queued = rawResults.map(toProvider).filter(Boolean);
      const merged = mergeProviders(queued).slice(0, config2.maxLiveProviders);
      const starterKeys = /* @__PURE__ */ new Set();
      for (const p of starterList) {
        starterKeys.add(rootDomain(hostOf(p.url) || p.domain || ""));
        starterKeys.add(keyOfName(p.name));
      }
      const seen = new Set(starterKeys);
      let live = 0;
      for (const p of merged) {
        const keys = [rootDomain(hostOf(p.url) || p.domain || ""), keyOfName(p.name)];
        if (!keys.some((k) => seen.has(k))) live += 1;
        keys.forEach((k) => seen.add(k));
      }
      return { providers: combine(starterList, merged), live };
    }
    module.exports = {
      extractFeatures,
      toProvider,
      mergeProviders,
      combine,
      buildProviders,
      providerName,
      rootDomain,
      cleanUrl,
      hostOf,
      isBlocked
    };
  }
});

// lib/storage.js
var require_storage = __commonJS({
  "lib/storage.js"(exports, module) {
    "use strict";
    function getDb() {
      try {
        if (typeof globalThis !== "undefined" && globalThis.__VPS_DB) return globalThis.__VPS_DB;
      } catch (e) {
      }
      return null;
    }
    async function ensureSchema(db) {
      if (!db) return;
      if (db._schemaReady) return;
      await db.prepare(
        "CREATE TABLE IF NOT EXISTS offers (domain TEXT PRIMARY KEY, name TEXT, url TEXT, summary TEXT, credit_card TEXT, flags TEXT, badges TEXT, source TEXT, verified INTEGER, quality INTEGER, last_checked TEXT, updated_at TEXT)"
      ).run();
      await db.prepare("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)").run();
      db._schemaReady = true;
    }
    async function getMeta(db, key) {
      if (!db) return null;
      await ensureSchema(db);
      const row = await db.prepare("SELECT value FROM meta WHERE key = ?").bind(key).first();
      return row ? row.value : null;
    }
    async function setMeta(db, key, value) {
      if (!db) return;
      await ensureSchema(db);
      await db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, String(value)).run();
    }
    function rowToProvider(r) {
      let flags = {};
      let badges = [];
      try {
        flags = JSON.parse(r.flags || "{}");
      } catch (e) {
        flags = {};
      }
      try {
        badges = JSON.parse(r.badges || "[]");
      } catch (e) {
        badges = [];
      }
      return {
        name: r.name || "Unknown",
        url: r.url || "",
        domain: r.domain || "",
        summary: r.summary || "",
        creditCard: r.credit_card || "unknown",
        flags,
        badges,
        source: r.source || "web",
        verified: r.verified === 1,
        quality: Number(r.quality) || 0,
        lastChecked: r.last_checked || null
      };
    }
    async function readOffers(db) {
      if (!db) return [];
      await ensureSchema(db);
      const res = await db.prepare("SELECT * FROM offers").all();
      const rows = res && Array.isArray(res.results) ? res.results : [];
      return rows.map(rowToProvider);
    }
    async function writeOffers(db, offers) {
      if (!db) return;
      await ensureSchema(db);
      await db.prepare("DELETE FROM offers").run();
      for (const p of offers) {
        await db.prepare(
          "INSERT INTO offers (domain, name, url, summary, credit_card, flags, badges, source, verified, quality, last_checked, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(
          p.domain || "",
          p.name || "",
          p.url || "",
          p.summary || "",
          p.creditCard || "unknown",
          JSON.stringify(p.flags || {}),
          JSON.stringify(p.badges || []),
          p.source || "web",
          p.verified ? 1 : 0,
          Number(p.quality) || 0,
          p.lastChecked || null,
          (/* @__PURE__ */ new Date()).toISOString()
        ).run();
      }
    }
    function currentMonthKey() {
      const d = /* @__PURE__ */ new Date();
      return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
    }
    async function getCreditUsage(db) {
      if (!db) return { month: currentMonthKey(), used: 0 };
      await ensureSchema(db);
      const month = currentMonthKey();
      const storedMonth = await getMeta(db, "credit_month");
      let used = parseInt(await getMeta(db, "credit_used"), 10);
      if (!Number.isFinite(used)) used = 0;
      if (storedMonth !== month) {
        used = 0;
        await setMeta(db, "credit_month", month);
        await setMeta(db, "credit_used", "0");
      }
      return { month, used };
    }
    async function addCredits(db, n) {
      if (!db) return;
      const usage = await getCreditUsage(db);
      await setMeta(db, "credit_used", String(usage.used + n));
      await setMeta(db, "credit_month", usage.month);
    }
    module.exports = {
      getDb,
      ensureSchema,
      getMeta,
      setMeta,
      readOffers,
      writeOffers,
      getCreditUsage,
      addCredits,
      rowToProvider
    };
  }
});

// lib/search-service.js
var require_search_service = __commonJS({
  "lib/search-service.js"(exports, module) {
    "use strict";
    var config2 = require_config();
    var STARTERS = require_starters();
    var { TtlCache, SingleFlight } = require_cache();
    var { searchAll } = require_tavily();
    var { buildProviders, combine, mergeProviders, toProvider } = require_providers();
    var storage = require_storage();
    var CACHE_KEY = "search";
    var cache = new TtlCache({ ttlMs: config2.cacheTtlMs, maxEntries: config2.cacheMaxEntries });
    var flight = new SingleFlight();
    var memoryCursor = 0;
    function baseMeta(extra) {
      return {
        live: 0,
        starter: STARTERS.length,
        queries: config2.queries.length,
        raw: 0,
        errors: [],
        keyMissing: false,
        keyInvalid: false,
        partial: false,
        cached: false,
        stale: false,
        ...extra
      };
    }
    function starterResponse2(extraMeta) {
      const { providers } = buildProviders(STARTERS, []);
      return {
        updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        providers,
        meta: baseMeta(extraMeta)
      };
    }
    function fromCache(stored, extraMeta) {
      return {
        updatedAt: stored.updatedAt,
        providers: stored.providers,
        meta: { ...stored.meta, cached: true, ...extraMeta }
      };
    }
    function isKeyInvalid(errors) {
      return errors.some((e) => /\b(401|403|422)\b|invalid api key|unauthorized/i.test(e));
    }
    function cloneProvider(p) {
      return {
        ...p,
        flags: { ...p.flags || {} },
        badges: (p.badges || []).map((b) => ({ ...b }))
      };
    }
    function batchSize() {
      return config2.batchSize || 8;
    }
    function batchCount() {
      return Math.max(1, Math.ceil(config2.queries.length / batchSize()));
    }
    function selectBatch(cursor) {
      const idx = (cursor % batchCount() + batchCount()) % batchCount();
      const start = idx * batchSize();
      return config2.queries.slice(start, start + batchSize());
    }
    async function getCursor(db) {
      if (db) {
        try {
          const v = await storage.getMeta(db, "query_cursor");
          if (v == null) return 0;
          const n = parseInt(v, 10);
          return Number.isFinite(n) ? n : 0;
        } catch (e) {
          return 0;
        }
      }
      return memoryCursor;
    }
    async function setCursor(db, value) {
      if (db) {
        try {
          await storage.setMeta(db, "query_cursor", String(value));
        } catch (e) {
        }
      } else {
        memoryCursor = value;
      }
    }
    async function runLiveSearch(apiKey) {
      const db = storage.getDb();
      let cursor = 0;
      try {
        cursor = await getCursor(db);
      } catch (e) {
        cursor = 0;
      }
      const batch = selectBatch(cursor);
      const batchCredits = batch.length * (config2.creditsPerQuery || 2);
      if (db) {
        try {
          const usage = await storage.getCreditUsage(db);
          if (usage.used + batchCredits > (config2.creditCap || 900)) {
            const old = cache.get(CACHE_KEY);
            if (old) return fromCache(old.value, { stale: true, source: "cache", creditGuard: true });
            try {
              const d1 = await storage.readOffers(db);
              if (d1 && d1.length) {
                const providers = combine(STARTERS, d1);
                return {
                  updatedAt: await storage.getMeta(db, "last_refresh") || (/* @__PURE__ */ new Date()).toISOString(),
                  providers,
                  meta: baseMeta({ live: d1.length, cached: true, stale: true, source: "cache", creditGuard: true })
                };
              }
            } catch (e) {
            }
            return starterResponse2({ creditGuard: true, fallback: true });
          }
        } catch (e) {
        }
      }
      let raw = [];
      let errors = [];
      try {
        const result = await searchAll(batch, apiKey, config2);
        raw = result.raw;
        errors = result.errors;
      } catch (err) {
        errors = [String(err && err.message || err).slice(0, 140)];
      }
      const keyInvalid = isKeyInvalid(errors);
      const queued = raw.map(toProvider).filter(Boolean);
      const mergedNew = mergeProviders(queued).slice(0, config2.maxLiveProviders);
      let previousWeb = [];
      const oldCache = cache.get(CACHE_KEY);
      if (oldCache && oldCache.value) {
        previousWeb = (oldCache.value.providers || []).filter((p) => p.source === "web").map(cloneProvider);
      }
      let d1Web = [];
      if (db) {
        try {
          d1Web = await storage.readOffers(db);
        } catch (e) {
          d1Web = [];
        }
      }
      const accumulated = mergeProviders([...d1Web, ...previousWeb, ...mergedNew]).slice(0, config2.maxLiveProviders);
      if (keyInvalid) {
        const old = cache.get(CACHE_KEY);
        if (old) return fromCache(old.value, { stale: true, errors, keyInvalid });
        return starterResponse2({ errors, keyInvalid, live: 0, raw: raw.length, fallback: true });
      }
      if (errors.length === batch.length && mergedNew.length === 0 && accumulated.length === 0) {
        const old = cache.get(CACHE_KEY);
        if (old) return fromCache(old.value, { stale: true, errors });
        return starterResponse2({ errors, live: 0, raw: raw.length, fallback: true });
      }
      const allFailed = errors.length === batch.length && mergedNew.length === 0;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      if (db) {
        try {
          await storage.writeOffers(db, accumulated);
          await setCursor(db, (cursor + 1) % batchCount());
          if (!allFailed) await storage.addCredits(db, batchCredits);
          await storage.setMeta(db, "last_refresh", now);
        } catch (e) {
          console.error("[search-service] D1 write failed:", e);
        }
      } else {
        memoryCursor = (cursor + 1) % batchCount();
      }
      const combinedProviders = combine(STARTERS, accumulated);
      const fresh = {
        updatedAt: now,
        providers: combinedProviders,
        meta: baseMeta({
          live: accumulated.length,
          raw: raw.length,
          errors,
          keyInvalid: false,
          partial: errors.length > 0,
          cached: false,
          stale: allFailed,
          source: "live",
          creditGuard: false
        })
      };
      if (!allFailed) cache.set(CACHE_KEY, fresh);
      return fresh;
    }
    function refreshInBackground(apiKey) {
      flight.run(CACHE_KEY, () => runLiveSearch(apiKey)).catch((err) => console.error("[search-service] background refresh failed:", err));
    }
    async function getSearchResult(apiKey) {
      if (!apiKey) return starterResponse2({ keyMissing: true });
      const entry = cache.get(CACHE_KEY);
      if (entry && entry.fresh) {
        return fromCache(entry.value, { stale: false, source: "cache" });
      }
      if (flight.has(CACHE_KEY)) {
        if (entry) return fromCache(entry.value, { stale: true, refreshing: true });
        try {
          const shared = await flight.run(CACHE_KEY, () => runLiveSearch(apiKey));
          return { ...shared, meta: { ...shared.meta, cached: true, shared: true } };
        } catch {
          return starterResponse2({ fallback: true });
        }
      }
      if (entry) {
        refreshInBackground(apiKey);
        return fromCache(entry.value, { stale: true, refreshing: true });
      }
      const db = storage.getDb();
      if (db) {
        try {
          const d1 = await storage.readOffers(db);
          if (d1 && d1.length) {
            const providers = combine(STARTERS, d1);
            const lastRefresh = await storage.getMeta(db, "last_refresh");
            refreshInBackground(apiKey);
            return {
              updatedAt: lastRefresh || (/* @__PURE__ */ new Date()).toISOString(),
              providers,
              meta: baseMeta({ live: d1.length, cached: true, stale: true, source: "cache", refreshing: true })
            };
          }
        } catch (e) {
        }
      }
      try {
        return await flight.run(CACHE_KEY, () => runLiveSearch(apiKey));
      } catch (err) {
        console.error("[search-service] unexpected search error:", err);
        return starterResponse2({ fallback: true });
      }
    }
    module.exports = {
      getSearchResult,
      starterResponse: starterResponse2,
      // For tests only:
      _cache: cache,
      _flight: flight
    };
  }
});

// api/search.js
var require_search = __commonJS({
  "api/search.js"(exports, module) {
    "use strict";
    var config2 = require_config();
    var { RateLimiter } = require_rate_limit();
    var { getSearchResult } = require_search_service();
    var limiter = new RateLimiter({
      windowMs: config2.rateLimitWindowMs,
      max: config2.rateLimitMax
    });
    var RATE_LIMIT_MESSAGE = "\u062A\u0639\u062F\u0627\u062F \u062C\u0633\u062A\u062C\u0648\u0647\u0627\u06CC \u062A\u0648 \u062F\u0631 \u06CC\u06A9 \u062F\u0642\u06CC\u0642\u0647 \u0632\u06CC\u0627\u062F \u0634\u062F. \u0644\u0637\u0641\u0627\u064B \u06A9\u0645\u06CC \u0635\u0628\u0631 \u06A9\u0646 \u0648 \u0628\u0639\u062F \u062F\u0648\u0628\u0627\u0631\u0647 \u0627\u0645\u062A\u062D\u0627\u0646 \u06A9\u0646.";
    function clientIp(req) {
      const forwarded = req.headers && req.headers["x-forwarded-for"];
      if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
      if (Array.isArray(forwarded) && forwarded.length) return String(forwarded[0]).split(",")[0].trim();
      return req.socket && req.socket.remoteAddress || "unknown";
    }
    function sendJson(res, status, body, headers) {
      const meta = body && body.meta;
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      if (status === 200 && meta && (meta.source === "live" || meta.cached && meta.live > 0)) {
        const ttlSec = Math.max(1, Math.round(config2.cacheTtlMs / 1e3));
        res.setHeader("Cache-Control", `public, s-maxage=${ttlSec}, stale-while-revalidate=300`);
      } else {
        res.setHeader("Cache-Control", "no-store");
      }
      if (headers) {
        for (const name of Object.keys(headers)) res.setHeader(name, headers[name]);
      }
      res.end(JSON.stringify(body));
    }
    async function handler2(req, res) {
      if (req.method && req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET");
        return sendJson(res, 405, { error: "method_not_allowed", message: "Use GET." });
      }
      const limit = limiter.check(clientIp(req));
      if (!limit.allowed) {
        return sendJson(
          res,
          429,
          { error: "rate_limited", message: RATE_LIMIT_MESSAGE, retryAfterSec: limit.retryAfterSec },
          { "Retry-After": String(limit.retryAfterSec) }
        );
      }
      const apiKey = String(__vpsEnv.TAVILY_API_KEY || "").trim();
      try {
        const body = await getSearchResult(apiKey);
        return sendJson(res, 200, body);
      } catch (err) {
        console.error("[api/search] unexpected error:", err);
        const { starterResponse: starterResponse2 } = require_search_service();
        return sendJson(res, 200, starterResponse2({ fallback: true }));
      }
    }
    module.exports = handler2;
    module.exports.config = { maxDuration: 15 };
    module.exports._internals = { clientIp };
  }
});

// sites/worker.js
var import_search = __toESM(require_search());
var import_config = __toESM(require_config());
var import_search_service = __toESM(require_search_service());
var API_PATH = "/api/search";
var API_CACHE_KEY = "https://free-vps-hunter.internal/api/search?v=6";
var JSON_TYPE = "application/json; charset=utf-8";
var NO_STORE = "no-store";
function lowerHeaders(request) {
  const out = {};
  for (const [name, value] of request.headers) out[name.toLowerCase()] = value;
  return out;
}
function applyEnv(env) {
  env = env || {};
  __vpsEnv.TAVILY_API_KEY = typeof env.TAVILY_API_KEY === "string" ? env.TAVILY_API_KEY : "";
  globalThis.__VPS_DB = env && env.DB ? env.DB : null;
  import_config.default.tavilyEndpoint = env.TAVILY_ENDPOINT || "https://api.tavily.com/search";
  const deadline = Number(env.SEARCH_DEADLINE_MS);
  if (Number.isFinite(deadline) && deadline > 0) import_config.default.searchDeadlineMs = Math.floor(deadline);
  const timeout = Number(env.TAVILY_TIMEOUT_MS);
  if (Number.isFinite(timeout) && timeout > 0) import_config.default.tavilyTimeoutMs = Math.floor(timeout);
}
async function runApi(request) {
  const headers = lowerHeaders(request);
  const forwarded = String(headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = headers["cf-connecting-ip"] || forwarded || "unknown";
  headers["x-forwarded-for"] = ip;
  const req = {
    method: (request.method || "GET").toUpperCase(),
    headers,
    socket: { remoteAddress: ip }
  };
  const out = { statusCode: 200, headers: {}, chunks: [] };
  const decoder = new TextDecoder();
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) {
      out.headers[name] = String(value);
    },
    getHeader(name) {
      return out.headers[name];
    },
    end(chunk) {
      if (chunk !== void 0 && chunk !== null) {
        out.chunks.push(typeof chunk === "string" ? chunk : decoder.decode(chunk));
      }
      out.statusCode = res.statusCode;
      res.headersSent = true;
    }
  };
  await (0, import_search.default)(req, res);
  return { status: out.statusCode, headers: out.headers, body: out.chunks.join("") };
}
function edgeCache() {
  try {
    if (typeof caches !== "undefined" && caches && caches.default) return caches.default;
  } catch {
  }
  return null;
}
async function handleApi(request, ctx) {
  const method = (request.method || "GET").toUpperCase();
  const cache = method === "GET" ? edgeCache() : null;
  const cacheKey = new Request(API_CACHE_KEY, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch {
    }
  }
  let result;
  try {
    result = await runApi(request);
  } catch (err) {
    console.error("[sites/worker] unexpected error:", err);
    result = {
      status: 200,
      headers: { "Content-Type": JSON_TYPE, "Cache-Control": NO_STORE },
      body: JSON.stringify((0, import_search_service.starterResponse)({ fallback: true }))
    };
  }
  const headers = new Headers();
  for (const name of Object.keys(result.headers)) headers.set(name, result.headers[name]);
  const body = method === "HEAD" ? null : result.body;
  const response = new Response(body, { status: result.status, headers });
  const cacheControl = String(result.headers["Cache-Control"] || result.headers["cache-control"] || "");
  if (cache && result.status === 200 && cacheControl.includes("public")) {
    try {
      const put = cache.put(cacheKey, response.clone());
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
      else await put;
    } catch {
    }
  }
  return response;
}
var worker_default = {
  async fetch(request, env, ctx) {
    applyEnv(env);
    const url = new URL(request.url);
    if (url.pathname === API_PATH || url.pathname === API_PATH + "/") {
      return handleApi(request, ctx);
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
};
export {
  worker_default as default
};
