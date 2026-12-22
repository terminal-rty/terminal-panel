/**
 * Free VPS Hunter — provider logic (no network, no HTTP).
 *
 * Takes raw web search results and turns them into clean "provider" objects:
 *   - keeps only results that look like a VPS / cloud offer
 *   - pulls out RAM, CPU, disk, time limit, price and the credit card rule
 *   - builds colored badges and the four filter flags
 *   - removes duplicates (same domain or same provider name)
 *   - merges the live results with the built-in starter list
 *
 * Everything in this file is a pure function, so it is easy to test.
 */

"use strict";

const config = require("./config");

/* Social, video, Q&A and review sites are not VPS providers. Skip them. */
const BLOCKED_HOSTS = [
  "reddit.com", "youtube.com", "youtu.be", "quora.com", "facebook.com",
  "instagram.com", "pinterest.com", "tiktok.com", "twitter.com", "x.com",
  "linkedin.com", "wikipedia.org", "medium.com", "stackoverflow.com",
  "serverfault.com", "trustpilot.com", "g2.com", "play.google.com",
  "apps.apple.com", "github.com", "discord.com", "t.me", "telegram.me",
  "dev.to", "hashnode.com", "techradar.com", "pcmag.com", "tomshardware.com",
  "geeksforgeeks.org", "w3schools.com", "digitaltrends.com", "cnet.com",
  "forbes.com", "businessinsider.com", "zapier.com", "alternativeto.net",
];

/* Second-level suffixes that belong to the domain name (example.co.uk). */
const TWO_PART_TLDS = new Set([
  "co.uk", "org.uk", "ac.uk", "com.au", "net.au", "co.in", "com.br",
  "com.cn", "com.tw", "co.jp", "com.sg", "co.za", "com.tr", "com.mx",
  "co.id", "com.hk", "com.my", "co.kr", "com.ar", "com.co",
]);

/* Nicer names for some host names. */
const HOST_NAME_OVERRIDES = {
  aws: "AWS", ibm: "IBM", gcp: "Google Cloud", digitalocean: "DigitalOcean",
  linode: "Linode", vultr: "Vultr", hetzner: "Hetzner", ovh: "OVHcloud",
  ionos: "IONOS", kamatera: "Kamatera",
};

/* Words that mean "this title is an article, not a provider name". */
const GENERIC_NAME_WORDS =
  /\b(free|vps|vpses|cloud|server|servers|hosting|host|trial|credit|credits|cheap|best|top|list|guide|review|reviews|deal|deals|no|without|card|vs|compare)\b/i;

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

/** Remove tracking query strings. Keep the origin and the path. */
function cleanUrl(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.origin + u.pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

/** "cloud.google.com" -> "google.com", "foo.co.uk" -> "foo.co.uk" */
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

/* ------------------------------------------------------------------ */
/* Name and summary                                                    */
/* ------------------------------------------------------------------ */

function nameFromHost(host) {
  const root = rootDomain(host);
  const label = (root.split(".")[0] || "").toLowerCase();
  if (HOST_NAME_OVERRIDES[label]) return HOST_NAME_OVERRIDES[label];
  const pretty = label.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return pretty || "Unknown";
}

/**
 * Try to get the provider name from the page title, for example
 * "Hostinger - Free VPS Trial | 1GB RAM" -> "Hostinger".
 * If the first part looks like an article title, use the domain instead.
 */
function providerName(title, host) {
  const first = String(title || "")
    .split(/\s+[-–—|:]\s+/)[0]
    .replace(/\([^)]*\)/g, "")
    .trim();
  const looksLikeName =
    first.length >= 2 &&
    first.length <= 26 &&
    /[A-Za-z]/.test(first) &&
    !GENERIC_NAME_WORDS.test(first) &&
    !/https?:|www\.|\.(com|io|net|org|co)\b/i.test(first);
  return looksLikeName ? first : nameFromHost(host);
}

function makeSummary(content) {
  const s = String(content || "")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—•|:]+/, "")
    .trim();
  if (s.length <= 200) return s;
  const cut = s.slice(0, 200);
  const lastSpace = cut.lastIndexOf(" ");
  return cut.slice(0, lastSpace > 140 ? lastSpace : 200).trim() + "…";
}

/* ------------------------------------------------------------------ */
/* Deal extraction                                                     */
/* ------------------------------------------------------------------ */

/** Find a short time limit like "1 Hour", "24 Hours", "30 Days", "12 Months". */
function pickTimeLabel(t) {
  const hours = [...t.matchAll(/\b(\d{1,3})\s*(?:-|\s)?\s*(?:hours?|hrs?)\b/gi)]
    .map((m) => +m[1])
    .filter((n) => n >= 1 && n <= 72);
  if (hours.length) return hours[0] === 1 ? "1 Hour" : `${hours[0]} Hours`;

  const days = [...t.matchAll(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:days?)\b/gi)]
    .map((m) => +m[1])
    .filter((n) => n >= 1 && n <= 60);
  if (days.length) return days[0] === 1 ? "1 Day" : `${days[0]} Days`;

  const months = [...t.matchAll(/\b(\d{1,2})\s*(?:-|\s)?\s*(?:months?|mo)\b/gi)]
    .map((m) => +m[1])
    .filter((n) => n >= 1 && n <= 36);
  if (months.length) return months[0] === 1 ? "1 Month" : `${months[0]} Months`;

  return "";
}

/**
 * Read one text (title + snippet) and pull out the deal details.
 * Returns the credit card rule, badges and four filter flags.
 */
function extractFeatures(text) {
  const t = ` ${String(text || "").replace(/\s+/g, " ")} `;
  const badges = [];

  /* 1. Credit card rule. Check the "no card" form first. */
  let creditCard = "unknown";
  if (/\b(?:no|without)\s+(?:a\s+)?(?:credit\s+|debit\s+)?card\b|\bno\s+cc\b/i.test(t)) {
    creditCard = "none";
  } else if (
    /\bcredit\s+card\s+(?:is\s+)?required\b|\brequires?\s+(?:a\s+)?(?:credit|debit)\s+card\b|\b(?:credit|debit)\s+card\s+(?:is\s+)?(?:needed|mandatory)\b|\bcard\s+required\b/i.test(t)
  ) {
    creditCard = "required";
  }

  /* 2. Free forever, free trial and credits. */
  const freeForever =
    /\b(?:always[\s-]?free|free\s+forever|forever[\s-]?free|permanently\s+free|free\s+for\s+life|no\s+time\s+limit)\b/i.test(t);
  const creditMatch = t.match(/\$\s?(\d{2,4})\b[^.!?]{0,30}?\bcredits?\b/i);
  const freeCredits = /\bfree\s+credits?\b/i.test(t);
  const hasTrial = /\bfree\s+trial\b|\btrial\b/i.test(t);
  const timeLabel = pickTimeLabel(t);

  /* 3. Specs: RAM, CPU, disk. */
  const ramMatch =
    t.match(/\b(\d+(?:\.\d+)?)\s*(GB|MB)\s*(?:of\s+)?(?:RAM|memory)\b/i) ||
    t.match(/\b(?:RAM|memory)\s*:?\s*(\d+(?:\.\d+)?)\s*(GB|MB)\b/i);
  const ramLabel = ramMatch ? `${ramMatch[1]}${ramMatch[2].toUpperCase()} RAM` : "";

  const cpuMatch = t.match(/\b(\d{1,2})\s*(?:x\s*)?(?:vCPU|vCPUs|CPU|cores?)\b/i);
  const cpuLabel = cpuMatch && +cpuMatch[1] >= 1 && +cpuMatch[1] <= 64 ? `${cpuMatch[1]} vCPU` : "";

  const diskMatch = t.match(/\b(\d+(?:\.\d+)?)\s*(GB|TB)\s*(?:of\s+)?(?:SSD|NVMe|disk|storage|space)\b/i);
  const diskLabel = diskMatch ? `${diskMatch[1]}${diskMatch[2].toUpperCase()} Disk` : "";

  /* 4. Price at or under $1 (free counts too). */
  const prices = [...t.matchAll(/\$\s?(\d+(?:\.\d+)?)/g)]
    .map((m) => parseFloat(m[1]))
    .filter(Number.isFinite);
  const cheap = prices.filter((n) => n > 0 && n <= 1).sort((a, b) => a - b)[0];
  const priceLabel = cheap != null ? `$${formatMoney(cheap)}` : "";

  /* 5. Badges, in a nice reading order. */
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
      underOneDollar,
    },
  };
}

/* ------------------------------------------------------------------ */
/* From web result -> provider                                         */
/* ------------------------------------------------------------------ */

const LISTICLE_RE = /\b(top\s*\d+|\d+\s*best|best\s+\d+|best\s+free\s+vps|best\s+vps|comparison|vs\.?\s|review\s+of|roundup|alternatives\s+to)\b/i;

/** Keep a result only if it talks about servers and a free / cheap deal. */
function isRelevant(title, content) {
  const t = `${title} ${content}`;
  if (LISTICLE_RE.test(String(title || ""))) return false;
  const hostingWord =
    /\b(vps|vpses|server|servers|cloud|hosting|host|instance|instances|virtual\s+machine|vm|droplet|compute)\b|سرور|ماشین\s+مجازی|رایانش\s+ابری/i.test(t);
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
    lastChecked: null, // Search snippets are not an independent verification.
  };
}

/** Simple quality score (0-100). Higher is better. */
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

/* ------------------------------------------------------------------ */
/* Duplicate removal and merging                                       */
/* ------------------------------------------------------------------ */

function keyOfName(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Merge entries with the same domain or the same provider name. */
function mergeProviders(list) {
  const kept = [];
  const index = new Map();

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
        lastChecked: p.lastChecked || null,
      };
      kept.push(copy);
      keys.forEach((k) => index.set(k, copy));
      continue;
    }

    // Add new badges (no duplicates, at most 6).
    for (const b of p.badges) {
      if (existing.badges.length < 6 && !existing.badges.some((x) => x.label === b.label)) {
        existing.badges.push({ ...b });
      }
    }
    // Keep the richer text and the more specific credit card rule.
    if ((p.summary || "").length > (existing.summary || "").length + 20) existing.summary = p.summary;
    if (existing.creditCard === "unknown" && p.creditCard !== "unknown") existing.creditCard = p.creditCard;
    existing.verified = existing.verified || p.verified === true;
    existing.quality = Math.max(existing.quality || 0, Number(p.quality) || 0);
    if (!existing.lastChecked || (p.lastChecked && p.lastChecked > existing.lastChecked)) existing.lastChecked = p.lastChecked;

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
    lastChecked: p.lastChecked || null,
  }));
}

/** Put the live results together with the starter list, without repeats. */
function combine(starterList, liveList) {
  const starters = cloneProviders(starterList);
  const byKey = new Map();
  for (const p of starters) {
    byKey.set(rootDomain(hostOf(p.url) || p.domain || ""), p);
    byKey.set(keyOfName(p.name), p);
  }

  const extras = [];
  for (const p of liveList) {
    const hit = byKey.get(rootDomain(hostOf(p.url) || p.domain || "")) || byKey.get(keyOfName(p.name));
    if (hit) {
      // Live search confirmed this starter provider. Add anything it tells us.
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

  // Historical starter data is not evidence of current verification.
  for (const p of starters) {
    p.verified = false;
    p.lastChecked = null;
    if (!p.quality) p.quality = 100;
    if (p.lastChecked === undefined) p.lastChecked = null;
  }
  for (const p of extras) {
    p.verified = false;
    p.lastChecked = null;
    if (!p.quality) p.quality = 0;
  }

  const all = [...mergeProviders(extras).slice(0, config.maxLiveProviders), ...starters];

  // Best deals first: no card, free forever, then live results, then quality.
  const score = (p) =>
    (p.flags.noCreditCard ? 2 : 0) +
    (p.flags.freeForever ? 2 : 0) +
    (p.source === "web" ? 1 : 0) +
    (Number(p.quality) || 0) / 100;
  return all.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

/**
 * Turn raw Tavily results into the final provider list.
 * Returns { providers, live } where live is the number of new web providers.
 */
function buildProviders(starterList, rawResults) {
  const queued = rawResults.map(toProvider).filter(Boolean);
  const merged = mergeProviders(queued).slice(0, config.maxLiveProviders);

  // Count only the providers that are not already in the starter list.
  const starterKeys = new Set();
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
  isBlocked,
};
