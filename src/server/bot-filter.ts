import "server-only";

/**
 * Crawler detection for analytics writes.
 * Goal: never INSERT a view row for automated traffic.
 * We do NOT block these agents from reading the site — SEO depends on them.
 */

/** Set to false to allow users with stripped/empty User-Agents (common on some mobile browsers). */
const COUNT_EMPTY_UA_AS_BOT = false;

const BOT_UA_RE = new RegExp(
  [
    // generic automation markers
    "bot", "crawl", "spider", "scraper", "headless", "phantom", "selenium",
    "puppeteer", "playwright", "webdriver",
    // CLI / library clients
    "curl", "wget", "httpclient", "libwww", "python-requests", "python-urllib",
    "go-http-client", "java/", "okhttp", "axios", "node-fetch", "undici",
    "postman", "insomnia", "httpie", "ruby", "perl", "php/",
    // monitors / auditors
    "gtmetrix", "pagespeed", "lighthouse", "pingdom", "uptimerobot", "site24x7",
    "monitor", "validator", "w3c", "checkhttp", "scan", "nutch",
    // search engines
    "googlebot", "bingbot", "slurp", "baidu", "yandex", "sogou", "exalead",
    "genieo", "grapeshot", "archive", "wayback", "bytespider", "petalbot",
    // social / messaging previews
    "facebook", "facebot", "fbexternal", "twitter", "linkedin", "whatsapp",
    "telegram", "discord", "slack", "pinterest", "flipboard", "xing",
    "applebot", "apple-news", "preview",
    // AI trainers / crawlers
    "gptbot", "chatgpt", "oai-search", "claude", "anthropic", "cohere",
    "perplexity", "ccbot",
    // SEO tools
    "semrush", "ahrefs", "mj12", "dotbot", "rogerbot", "screaming", "serp",
    // feeds
    "feed", "rss",
    // hostile scanners
    "sqlmap", "nikto", "nmap", "masscan", "zgrab", "censys", "shodan",
    "hack", "inject", "spam"
  ].join("|"),
  "i"
);

/** Pull a UA string out of a Request, a Headers object, or a raw string. */
export function extractUserAgent(input: unknown): string | null {
  if (!input) return null;
  if (typeof input === "string") return input;
  const withHeaders = input as { headers?: { get?: (k: string) => string | null } };
  if (withHeaders.headers && typeof withHeaders.headers.get === "function") {
    return withHeaders.headers.get("user-agent");
  }
  const asHeaders = input as { get?: (k: string) => string | null };
  if (typeof asHeaders.get === "function") return asHeaders.get("user-agent");
  return null;
}

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return COUNT_EMPTY_UA_AS_BOT;
  return BOT_UA_RE.test(ua);
}

/**
 * Drop this in as the first line of any analytics write.
 * Accepts the Request/Headers your recorder already receives.
 */
export function viewShouldBeRecorded(input: unknown): boolean {
  return !isBotUserAgent(extractUserAgent(input));
}