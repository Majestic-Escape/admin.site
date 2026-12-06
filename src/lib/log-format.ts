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
