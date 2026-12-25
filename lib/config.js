/**
 * Free VPS Hunter — configuration.
 *
 * All tunable values live here. Most can be changed with environment
 * variables (see .env.example and HANDOFF.md) without editing code.
 */

"use strict";

/** Read a positive whole number from the environment, or use the fallback. */
function intEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

/** Queries sent to the web search API. Each query costs credits. */
const QUERIES = [
  "free VPS no credit card cloud server",
  "always free cloud compute virtual machine free tier",
  "free VPS hosting trial cloud server",
  "free cloud credits virtual machine new account",
  "free virtual server limited time offer cloud provider",
  "free cloud server no card verification requirements",
  "سرور مجازی رایگان بدون کارت بانکی تست رایگان",
  "ماشین مجازی رایگان سرویس ابری اعتبار رایگان",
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
  "VPS رایگان تست سرور مجازی ابری",
  "سرور ابری رایگان ماشین مجازی بدون کارت بانکی",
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
  "free VPS short trial server",
];

/*
 * Values are read once, when the process starts.
 * Vercel: set them in Project Settings -> Environment Variables.
 * Local:  put them in the .env file at the project root.
 */
const config = {
  queries: QUERIES,

  // Batching: each refresh runs only a small batch (rotated), to save credits.
  batchSize: intEnv("SEARCH_BATCH_SIZE", 8),
  creditCap: intEnv("SEARCH_CREDIT_CAP", 900),
  creditsPerQuery: 2,

  // Web search (Tavily)
  tavilyEndpoint: process.env.TAVILY_ENDPOINT || "https://api.tavily.com/search",
  tavilyTimeoutMs: intEnv("TAVILY_TIMEOUT_MS", 10000), // timeout for one request
  searchDeadlineMs: intEnv("SEARCH_DEADLINE_MS", 12000), // timeout for the whole search
  maxResultsPerQuery: intEnv("MAX_RESULTS_PER_QUERY", 20),
  maxLiveProviders: intEnv("MAX_LIVE_PROVIDERS", 500),

  // Result cache (server memory)
  cacheTtlMs: intEnv("SEARCH_CACHE_TTL_MS", 30 * 60 * 1000), // 30 minutes
  cacheMaxEntries: intEnv("SEARCH_CACHE_MAX_ENTRIES", 20),

  // Rate limit per IP address
  rateLimitMax: intEnv("RATE_LIMIT_MAX", 10),
  rateLimitWindowMs: intEnv("RATE_LIMIT_WINDOW_MS", 60 * 1000), // 1 minute
};

module.exports = config;
