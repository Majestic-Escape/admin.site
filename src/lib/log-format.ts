// Display helpers for the admin log screens (src/app/dashboard/logs). Times are
// shown in IST like the rest of the admin; nothing here invents a value. No
// imports on purpose: scripts/check-logs.mjs runs this file directly under Node.

// A real instant or null: the server sends ISO strings, never anything else.
function toDate(value: unknown): Date | null {
  const d = value instanceof Date ? value : typeof value === "string" || typeof value === "number" ? new Date(value) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
}

const IST = "Asia/Kolkata";
const dayFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short" });
const timeFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const fullFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });

// ICU puts a narrow no-break space before "am"/"pm" in some versions.
const tidy = (s: string) => s.replace(/[  ]/g, " ");

/** "5 Dec" over "10:32:45 am", and the full instant for a tooltip. */
export function formatLogTime(value: unknown): { day: string; time: string; title: string } {
  const d = toDate(value);
  if (!d) return { day: "—", time: "", title: "" };
  return { day: dayFormatter.format(d), time: tidy(timeFormatter.format(d)), title: `${tidy(fullFormatter.format(d))} IST` };
}

/** "850 ms" / "2.4 s". */
export function formatDuration(ms: unknown): string {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "—";
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}

/** Paise to rupees for a webhook amount: "₹23,400". */
export function formatPaise(paise: unknown, currency = "INR"): string {
  if (typeof paise !== "number" || !Number.isFinite(paise)) return "—";
  const rupees = paise / 100;
  const formatted = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(rupees);
  return currency === "INR" ? `₹${formatted}` : `${formatted} ${currency}`;
}

/** The `from` of a period filter, computed when the request is made so "last 24 hours" is never stale. */
export function periodStart(period: string, now = Date.now()): string | null {
  const hours = ({ "1h": 1, "24h": 24, "7d": 24 * 7, "30d": 24 * 30 } as Record<string, number>)[period];
  return hours ? new Date(now - hours * 3600 * 1000).toISOString() : null;
}

export const PERIODS = [
  { value: "all", label: "Everything kept" },
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
] as const;

// What an audit action means, in the words an admin would use.
export const ACTION_LABELS: Record<string, string> = {
  "user.rename": "Renamed a user",
  "listing.delete": "Deleted a listing",
  "kyc.document.view": "Viewed a KYC document",
  "kyc.document.download": "Downloaded a KYC document",
  "kyc.document.manual_verify": "Verified a KYC document by hand",
  "admin.create": "Created an admin",
  "admin.rename": "Admin renamed themselves",
  "site.hero.stage": "Prepared a homepage banner",
  "site.hero.discard": "Discarded a banner draft",
  "site.hero.publish": "Published the homepage banner",
  "site.hero.alt": "Changed the banner description",
  "site.hero.reset": "Restored the default banner",
  "site.hero.draft_expire": "A banner draft expired",
  "site.sections.update": "Changed the website sections",
  "email.control.update": "Changed the platform email switch",
  "refund.retried": "Retried a refund",
  "refund.settled_manually": "Marked a refund as paid another way",
};
export const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

export const WEBHOOK_EVENTS = ["payment.captured", "payment.authorized", "order.paid", "payout.processed", "payout.initiated", "payout.reversed", "payout.updated", "payout.pending", "payout.rejected"];

export const OUTCOME_LABELS: Record<string, string> = {
  processed: "Processed",
  duplicate: "Duplicate",
  late_capture: "Late payment, refunded",
  needs_attention: "Needs attention",
  refused: "Refused",
  ignored_unknown_order: "Not our order",
  ignored_event: "Event not used",
  no_match: "No matching payout",
  missing_id: "No id in the event",
  noted: "Noted",
  error: "Error",
  rejected_signature: "Bad signature",
  rejected_json: "Not JSON",
};
// green = fine, amber = look at it, red = a failure
export const OUTCOME_TONE: Record<string, "ok" | "warn" | "bad" | "muted"> = {
  processed: "ok",
  duplicate: "muted",
  late_capture: "warn",
  needs_attention: "warn",
  refused: "warn",
  ignored_unknown_order: "muted",
  ignored_event: "muted",
  no_match: "warn",
  missing_id: "warn",
  noted: "muted",
  error: "bad",
  rejected_signature: "bad",
  rejected_json: "bad",
};

export const EMAIL_KIND_LABELS: Record<string, string> = {
  template: "Template mail",
  notification: "Notification",
  code: "Sign-in code",
  admin_code: "Admin sign-in code",
};
export const EMAIL_REASON_LABELS: Record<string, string> = {
  emails_off: "Emails are switched off",
  codes_off: "Sign-in codes are switched off",
  test_address: "Test address, never mailed",
};

// --- the record view (every detail of one row) -----------------------------------------------

const exactFormatter = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3, hour12: true });

/** "6 Dec 2026, 4:05:12.345 pm IST": the exact instant, to the millisecond. */
export function formatExactTime(value: unknown): string {
  const d = toDate(value);
  return d ? `${tidy(exactFormatter.format(d))} IST` : "—";
}

/** The same instant in UTC, as the server stores it. */
export function formatUtc(value: unknown): string {
  const d = toDate(value);
  return d ? d.toISOString() : "—";
}

/** "just now", "3 min ago", "2 days ago". */
export function formatAgo(value: unknown, now = Date.now()): string {
  const d = toDate(value);
  if (!d) return "—";
  const s = Math.round((now - d.getTime()) / 1000);
  if (s < -5) return "in the future";
  if (s < 5) return "just now";
  if (s < 60) return `${s} s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** "1.5 KB". */
export function formatBytes(n: unknown): string {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return "—";
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** "India" for "IN"; the code itself when the browser does not know it. */
export function countryName(code: unknown): string {
  if (typeof code !== "string" || !/^[A-Za-z][A-Za-z0-9]$/.test(code)) return ""; // Cloudflare also sends XX (unknown) and T1 (Tor)
  const upper = code.toUpperCase();
  if (upper === "XX") return "Unknown country";
  if (upper === "T1") return "Tor network";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(upper) || upper;
  } catch {
    return upper;
  }
}

const STATUS_TEXT: Record<number, string> = {
  200: "OK", 201: "Created", 202: "Accepted", 204: "No Content", 301: "Moved Permanently", 302: "Found", 304: "Not Modified",
  400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 410: "Gone",
  413: "Payload Too Large", 415: "Unsupported Media Type", 422: "Unprocessable Content", 429: "Too Many Requests",
  500: "Internal Server Error", 501: "Not Implemented", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout",
};
/** "404 Not Found". */
export function statusText(status: unknown): string {
  if (typeof status !== "number" || !Number.isFinite(status)) return "—";
  return STATUS_TEXT[status] ? `${status} ${STATUS_TEXT[status]}` : String(status);
}

export interface UserAgentInfo {
  browser: string;
  os: string;
  device: "Mobile" | "Tablet" | "Desktop" | "Bot" | "App" | "Tool" | "Unknown";
  summary: string;
}

const major = (v: string | undefined) => (v ? v.split(/[._]/)[0] : "");
/** "Chrome 126 on Android 14 (Mobile)" from a user agent string; null when there is none. Never throws, never guesses a version it does not see. */
export function parseUserAgent(ua: unknown): UserAgentInfo | null {
  const s = typeof ua === "string" ? ua.trim() : "";
  if (!s) return null;
  let m: RegExpMatchArray | null;
  let browser = "";
  let device: UserAgentInfo["device"] = "Unknown";

  const bot = /\b([A-Za-z]{2,20}bot(?=[\/;)])|baiduspider|slurp|facebookexternalhit|crawler|spider)/i.exec(s);
  if (bot) {
    browser = bot[1].charAt(0).toUpperCase() + bot[1].slice(1);
    device = "Bot";
  } else if ((m = /^curl\/([\d.]+)/i.exec(s))) (browser = `curl ${m[1]}`), (device = "Tool");
  else if ((m = /^PostmanRuntime\/([\d.]+)/i.exec(s))) (browser = `Postman ${m[1]}`), (device = "Tool");
  else if ((m = /^python-requests\/([\d.]+)/i.exec(s))) (browser = `python-requests ${m[1]}`), (device = "Tool");
  else if ((m = /^axios\/([\d.]+)/i.exec(s))) (browser = `axios ${m[1]}`), (device = "Tool");
  else if (/^(node|undici|node-fetch)/i.test(s)) (browser = "Node.js client"), (device = "Tool");
  else if ((m = /^okhttp\/([\d.]+)/i.exec(s))) (browser = `OkHttp ${m[1]} (Android app)`), (device = "App");
  else if ((m = /^Dart\/([\d.]+)/i.exec(s))) (browser = `Dart ${m[1]} (Flutter app)`), (device = "App");
  else if (/^Expo|ReactNative|React Native/i.test(s)) (browser = "React Native app"), (device = "App");
  else if ((m = /^[^/\s]+\/[\d.]+ CFNetwork\/[\d.]+/i.exec(s))) (browser = "iOS app (CFNetwork)"), (device = "App");

  if (!browser) {
    if ((m = /\bEdg(?:e|A|iOS)?\/([\d.]+)/.exec(s))) browser = `Edge ${major(m[1])}`;
    else if ((m = /\bOPR\/([\d.]+)/.exec(s))) browser = `Opera ${major(m[1])}`;
    else if ((m = /SamsungBrowser\/([\d.]+)/.exec(s))) browser = `Samsung Internet ${major(m[1])}`;
    else if ((m = /\b(?:Firefox|FxiOS)\/([\d.]+)/.exec(s))) browser = `Firefox ${major(m[1])}`;
    else if ((m = /\b(?:Chrome|CriOS)\/([\d.]+)/.exec(s))) browser = `Chrome ${major(m[1])}`;
    else if ((m = /Version\/([\d.]+).*Safari\//.exec(s))) browser = `Safari ${major(m[1])}`;
    else if (/MSIE |Trident\//.test(s)) browser = "Internet Explorer";
  }

  let os = "";
  if ((m = /\b(?:iPhone|iPad|iPod)\b.*?\bOS ([\d_]+)/.exec(s))) os = `iOS ${m[1].replace(/_/g, ".")}`;
  else if ((m = /\bAndroid ([\d.]+)/.exec(s))) os = `Android ${major(m[1])}`;
  else if (/\bAndroid\b/.test(s)) os = "Android";
  else if ((m = /Windows NT ([\d.]+)/.exec(s))) os = m[1] === "10.0" ? "Windows 10/11" : m[1] === "6.3" ? "Windows 8.1" : m[1] === "6.2" ? "Windows 8" : m[1] === "6.1" ? "Windows 7" : "Windows";
  else if ((m = /Mac OS X ([\d_.]+)/.exec(s))) os = `macOS ${m[1].replace(/_/g, ".")}`;
  else if (/CrOS/.test(s)) os = "ChromeOS";
  else if (/Linux/.test(s)) os = "Linux";

  if (device === "Unknown" && browser) {
    if (/iPad|Tablet|Nexus 7|Nexus 9|SM-T\d+/.test(s) || (/Android/.test(s) && !/Mobile/.test(s))) device = "Tablet";
    else if (/Mobile|iPhone|iPod/.test(s)) device = "Mobile";
    else device = "Desktop";
  }

  const left = browser && os ? `${browser} on ${os}` : browser || os;
  const summary = left ? (device !== "Unknown" && device !== "App" && device !== "Tool" ? `${left} (${device})` : left) : "";
  return { browser, os, device, summary };
}

// What each webhook outcome means, in words (server.me controllers/paymentController.js processWebhookEvent).
export const OUTCOME_HELP: Record<string, string> = {
  processed: "The event was applied: the booking or payout was updated.",
  duplicate: "This event had already been handled, so nothing changed.",
  late_capture: "The payment arrived after the booking could no longer take it, so it was refunded.",
  needs_attention: "The event could not be applied by itself. Someone should look at it.",
  refused: "The payment did not match the order (amount or state), so it was not applied and an alert was raised.",
  ignored_unknown_order: "A payment for an order this platform did not create. It was ignored.",
  ignored_event: "An event type the platform does not act on.",
  no_match: "No payout in the platform matches this event.",
  missing_id: "The event carried no payment or payout id, so it could not be matched.",
  noted: "Acknowledged. There was nothing to change.",
  error: "Something failed while handling the event. The answer was an error, so Razorpay tries again later.",
  rejected_signature: "The signature was wrong or missing, so the delivery was refused and its content was not trusted.",
  rejected_json: "The body was not valid JSON, so it could not be read.",
};

/** "keepSignInCodes" → "Keep sign in codes"; "nested.a" → "Nested › a". */
export function humanField(field: unknown): string {
  const s = String(field ?? "");
  if (!s) return "";
  const text = s
    .split(".")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase())
    .join(" › ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One value of a before/after pair, as a person reads it. */
export function formatChangeValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "empty";
  if (typeof v === "object") {
    try {
      return JSON.stringify(v);
    } catch {
      return "(unreadable)";
    }
  }
  return String(v);
}

/** The first changes of an audit entry as short lines: "Enabled: true → false" (and "+2 more"). */
export function changeLines(changes: unknown, max = 2): string[] {
  if (!Array.isArray(changes)) return [];
  const lines = changes.slice(0, max).map((c: { field?: unknown; from?: unknown; to?: unknown }) => `${humanField(c.field)}: ${formatChangeValue(c.from)} → ${formatChangeValue(c.to)}`);
  if (changes.length > max) lines.push(`+${changes.length - max} more`);
  return lines;
}
