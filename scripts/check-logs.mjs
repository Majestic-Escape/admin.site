// Log screen helpers (run: npm run check:logs; Node >= 22.18 runs the
// TypeScript module directly).
//
// src/lib/log-format.ts is what turns the log rows into what an admin reads:
// times in IST whatever the machine's time zone is, durations, paise to
// rupees, the "last 24 hours" window, the audit action names. The script
// re-runs itself under two other time zones and requires identical output,
// so a formatter that silently used the browser's zone fails here.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(here), "..");
const fmt = await import(pathToFileURL(path.join(root, "src/lib/log-format.ts")).href);

const problems = [];
const expect = (ok, what, got) => {
  if (!ok) problems.push(got === undefined ? what : `${what} (got ${JSON.stringify(got)})`);
};
const out = [];

// --- times: IST, whatever the machine's zone ----------------------------------
// IST is UTC+05:30: 18:29:59Z is still 5 Dec 23:59:59, 18:30:00Z is 6 Dec 00:00:00.
const before = fmt.formatLogTime("2026-12-05T18:29:59.000Z");
const after = fmt.formatLogTime("2026-12-05T18:30:00.000Z");
expect(before.day === "5 Dec" && before.time === "11:59:59 pm", "18:29:59Z is 5 Dec 11:59:59 pm IST", before);
expect(after.day === "6 Dec" && after.time === "12:00:00 am", "18:30:00Z is 6 Dec 12:00:00 am IST", after);
expect(/IST$/.test(after.title) && /2026/.test(after.title), "the tooltip names the zone and the year", after.title);
for (const bad of [undefined, null, "", "not a date", {}, NaN, [], true]) {
  const t = fmt.formatLogTime(bad);
  expect(t.day === "—" && t.time === "" && t.title === "", `a missing or invalid time (${JSON.stringify(bad)}) shows a dash, never "Invalid Date" or 1970`, t);
}
out.push(before, after);

// --- durations ----------------------------------------------------------------
for (const [input, want] of [[0, "0 ms"], [12, "12 ms"], [999, "999 ms"], [1000, "1.0 s"], [2400, "2.4 s"], [12.6, "13 ms"], [-1, "—"], [NaN, "—"], [undefined, "—"], ["5", "—"], [null, "—"]]) {
  const got = fmt.formatDuration(input);
  expect(got === want, `formatDuration(${String(input)}) is ${want}`, got);
  out.push(got);
}

// --- money: webhook amounts are paise -----------------------------------------
for (const [input, cur, want] of [[2340000, "INR", "₹23,400"], [150, "INR", "₹1.5"], [0, "INR", "₹0"], [100, "USD", "1 USD"], [undefined, "INR", "—"], [null, "INR", "—"], ["100", "INR", "—"], [NaN, "INR", "—"]]) {
  const got = fmt.formatPaise(input, cur);
  expect(got === want, `formatPaise(${String(input)}, ${cur}) is ${want}`, got);
  out.push(got);
}

// --- the period window: made when the request is made --------------------------
const NOW = Date.UTC(2026, 11, 6, 12, 0, 0);
expect(fmt.periodStart("all", NOW) === null, "everything kept has no lower bound");
expect(fmt.periodStart("nonsense", NOW) === null, "an unknown period is no lower bound, not an error");
expect(fmt.periodStart("1h", NOW) === "2026-12-06T11:00:00.000Z", "last hour");
expect(fmt.periodStart("24h", NOW) === "2026-12-05T12:00:00.000Z", "last 24 hours");
expect(fmt.periodStart("7d", NOW) === "2026-11-29T12:00:00.000Z", "last 7 days");
expect(fmt.periodStart("30d", NOW) === "2026-11-06T12:00:00.000Z", "last 30 days");
expect(fmt.PERIODS.every((p) => p.value === "all" || fmt.periodStart(p.value, NOW)), "every period offered in the dropdown resolves to a date");
out.push(fmt.periodStart("24h", NOW));

// --- names: every audit action has words, every webhook outcome a tone -------------
expect(fmt.actionLabel("email.control.update") === "Changed the platform email switch", "the email switch audit action has a label");
expect(fmt.actionLabel("something.new") === "something.new", "an action without a label is shown as it is");
for (const a of ["user.rename", "listing.delete", "kyc.document.view", "kyc.document.download", "kyc.document.manual_verify", "admin.create", "admin.rename", "site.hero.stage", "site.hero.discard", "site.hero.publish", "site.hero.alt", "site.hero.reset", "site.hero.draft_expire", "site.sections.update", "email.control.update", "refund.retried", "refund.settled_manually"]) {
  expect(fmt.ACTION_LABELS[a], `audit action ${a} is labelled`);
}
// the outcomes server.me models/WebhookLog.js can write
for (const o of ["processed", "duplicate", "late_capture", "needs_attention", "refused", "ignored_unknown_order", "ignored_event", "no_match", "missing_id", "noted", "error", "rejected_signature", "rejected_json"]) {
  expect(fmt.OUTCOME_LABELS[o] && ["ok", "warn", "bad", "muted"].includes(fmt.OUTCOME_TONE[o]), `webhook outcome ${o} has a label and a tone`);
}
for (const k of ["template", "notification", "code", "admin_code"]) expect(fmt.EMAIL_KIND_LABELS[k], `email kind ${k} is labelled`);
for (const r of ["emails_off", "codes_off", "test_address"]) expect(fmt.EMAIL_REASON_LABELS[r], `email reason ${r} is labelled`);
expect(fmt.WEBHOOK_EVENTS.includes("payment.captured") && fmt.WEBHOOK_EVENTS.includes("payout.processed"), "the webhook events the server handles are offered");

// --- identical under other time zones --------------------------------------------
if (!process.env.CHECK_LOGS_CHILD) {
  const here1 = JSON.stringify(out);
  for (const tz of ["America/New_York", "UTC"]) {
    const child = spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: tz, CHECK_LOGS_CHILD: "1" }, encoding: "utf8" });
    expect(child.status === 0, `the same checks pass with TZ=${tz}`, (child.stdout + child.stderr).slice(-300));
    expect(child.stdout.trim().split("\n").pop() === here1, `the output is identical with TZ=${tz}`);
  }
} else {
  console.log(JSON.stringify(out));
  process.exit(problems.length ? 1 : 0);
}

if (problems.length) {
  console.error(`check-logs: ${problems.length} problem(s)`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log(`check-logs: OK (times in IST under 3 time zones, durations, rupees, periods, ${Object.keys(fmt.ACTION_LABELS).length} audit actions, ${Object.keys(fmt.OUTCOME_LABELS).length} webhook outcomes)`);
