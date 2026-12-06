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

// --- the record view: exact time, ages, sizes, countries, devices, what changed ------------------
const T0 = "2026-12-06T10:35:12.345Z"; // 4:05:12.345 pm IST
expect(fmt.formatExactTime(T0) === "6 Dec 2026, 4:05:12.345 pm IST", "the exact time has the milliseconds and the zone", fmt.formatExactTime(T0));
expect(fmt.formatExactTime("nonsense") === "—" && fmt.formatExactTime(undefined) === "—", "an invalid time shows a dash");
expect(fmt.formatUtc(T0) === T0 && fmt.formatUtc(null) === "—", "UTC is the stored instant");
const t0 = Date.parse(T0);
for (const [ms, want] of [[3000, "just now"], [42000, "42 s ago"], [180000, "3 min ago"], [5 * 3600000, "5 h ago"], [24 * 3600000, "1 day ago"], [48 * 3600000, "2 days ago"], [-60000, "in the future"]]) {
  expect(fmt.formatAgo(T0, t0 + ms) === want, `formatAgo(+${ms} ms) is ${want}`, fmt.formatAgo(T0, t0 + ms));
}
expect(fmt.formatAgo("x", t0) === "—", "an invalid time has no age");
for (const [n, want] of [[0, "0 B"], [1023, "1023 B"], [1536, "1.5 KB"], [5 * 1024 * 1024, "5.0 MB"], [-1, "—"], ["5", "—"], [undefined, "—"]]) expect(fmt.formatBytes(n) === want, `formatBytes(${String(n)}) is ${want}`, fmt.formatBytes(n));
for (const [c, want] of [["IN", "India"], ["in", "India"], ["XX", "Unknown country"], ["T1", "Tor network"], ["India", ""], ["", ""], [undefined, ""], [5, ""]]) expect(fmt.countryName(c) === want, `countryName(${String(c)}) is "${want}"`, fmt.countryName(c));
expect(fmt.statusText(404) === "404 Not Found" && fmt.statusText(500) === "500 Internal Server Error" && fmt.statusText(418) === "418" && fmt.statusText("x") === "—", "status words");

const UA = {
  android: ["Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36", "Chrome 126", "Android 14", "Mobile", "Chrome 126 on Android 14 (Mobile)"],
  iphone: ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1", "Safari 17", "iOS 17.4", "Mobile", "Safari 17 on iOS 17.4 (Mobile)"],
  ipad: ["Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1", "Safari 17", "iOS 17.4", "Tablet", "Safari 17 on iOS 17.4 (Tablet)"],
  edge: ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0", "Edge 126", "Windows 10/11", "Desktop", "Edge 126 on Windows 10/11 (Desktop)"],
  firefox: ["Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0", "Firefox 127", "Linux", "Desktop", "Firefox 127 on Linux (Desktop)"],
  mac: ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36", "Chrome 126", "macOS 10.15.7", "Desktop", "Chrome 126 on macOS 10.15.7 (Desktop)"],
  curl: ["curl/8.5.0", "curl 8.5.0", "", "Tool", "curl 8.5.0"],
  bot: ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Googlebot", "", "Bot", "Googlebot (Bot)"],
  okhttp: ["okhttp/4.12.0", "OkHttp 4.12.0 (Android app)", "", "App", "OkHttp 4.12.0 (Android app)"],
};
for (const [name, [ua, browser, os, device, summary]] of Object.entries(UA)) {
  const got = fmt.parseUserAgent(ua);
  expect(got && got.browser === browser && got.os === os && got.device === device && got.summary === summary, `user agent ${name} reads as "${summary}"`, got);
  out.push(got && got.summary);
}
for (const bad of [undefined, null, "", "   ", 5, {}]) expect(fmt.parseUserAgent(bad) === null, `no user agent (${JSON.stringify(bad)}) is null`);
const cubot = fmt.parseUserAgent("Mozilla/5.0 (Linux; Android 13; Cubot X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36");
expect(cubot && cubot.device === "Mobile" && cubot.browser === "Chrome 126", "a phone called Cubot is not a bot", cubot);
for (const [ua, name] of [["Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", "Ahrefsbot"], ["Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", "Bingbot"], ["Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)", "Semrushbot"]]) {
  const b = fmt.parseUserAgent(ua);
  expect(b && b.device === "Bot" && b.browser.toLowerCase() === name.toLowerCase(), `${name} is a bot`, b);
}
const slow = Date.now();
fmt.parseUserAgent("a".repeat(16000));
expect(Date.now() - slow < 100, "a 16 KB string of letters is read in well under 100 ms");
expect(fmt.formatChangeValue({ a: 1 }) === '{"a":1}' && fmt.formatChangeValue(["x", "y"]) === '["x","y"]', "an object or a list in a change is written as JSON, never [object Object]");
const odd = fmt.parseUserAgent("Foo/1.0");
expect(odd && odd.summary === "" && odd.device === "Unknown", "an unknown agent has an empty summary, not a guess", odd);

expect(fmt.humanField("keepSignInCodes") === "Keep sign in codes" && fmt.humanField("nested.a") === "Nested › a" && fmt.humanField("enabled") === "Enabled" && fmt.humanField("") === "", "field names are read by a person");
expect(fmt.formatChangeValue(null) === "empty" && fmt.formatChangeValue("") === "empty" && fmt.formatChangeValue(false) === "false" && fmt.formatChangeValue(0) === "0", "empty values say empty, false and 0 stay");
const lines = fmt.changeLines([{ field: "enabled", from: true, to: false }, { field: "a", from: null, to: "x" }, { field: "b", from: 1, to: 2 }], 2);
expect(JSON.stringify(lines) === JSON.stringify(["Enabled: true → false", "A: empty → x", "+1 more"]), "the first changes are short lines, the rest a count", lines);
expect(fmt.changeLines(undefined).length === 0 && fmt.changeLines([]).length === 0, "no changes, no lines");
for (const o of Object.keys(fmt.OUTCOME_LABELS)) expect(fmt.OUTCOME_HELP[o], `webhook outcome ${o} is explained`);
out.push(fmt.formatExactTime(T0), fmt.formatAgo(T0, t0 + 180000), fmt.formatBytes(1536), fmt.countryName("IN"), fmt.humanField("keepSignInCodes"));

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
