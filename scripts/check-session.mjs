// Session renewal helpers (run: npm run check:session; Node >= 22.18 runs the
// TypeScript module directly).
//
// src/lib/session-refresh.ts decides WHEN the portal asks the server for a
// fresh token: only for a token that is still valid and at least a day old,
// read from the token's own dates. A wrong answer here means either a request
// on every tick (cost) or an admin signed out after 7 days (the bug this
// feature removes), so the edges are pinned: the exact day boundary, expiry,
// clock skew, unreadable tokens and how the new token is stored.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const s = await import(pathToFileURL(path.join(root, "src/lib/session-refresh.ts")).href);

const problems = [];
const expect = (ok, what, got) => {
  if (!ok) problems.push(got === undefined ? what : `${what} (got ${JSON.stringify(got)})`);
};

const DAY = 86400;
const NOW = 1_800_000_000; // a fixed "now", in seconds
const b64url = (obj, pad = false) => {
  const b = Buffer.from(typeof obj === "string" ? obj : JSON.stringify(obj)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  return pad ? b : b.replace(/=+$/, "");
};
const jwt = (claims) => `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(claims)}.sig`;
const aged = (ageSeconds, lifeSeconds = 7 * DAY) => jwt({ userId: "u1", iat: NOW - ageSeconds, exp: NOW - ageSeconds + lifeSeconds });

// --- reading the dates ----------------------------------------------------------
expect(s.RENEW_AFTER_SECONDS === DAY, "a token is renewed after one day, the same as the server's REFRESH_AFTER_SECONDS");
expect(JSON.stringify(s.tokenTimes(jwt({ iat: 100, exp: 200, userId: "x" }))) === '{"iat":100,"exp":200}', "reads iat and exp from the payload");
expect(s.tokenTimes(`h.${b64url({ iat: 1, exp: 2 }, true)}.s`)?.exp === 2, "a padded payload reads too");
// characters that differ between base64 and base64url (+ / become - _) and a non-ASCII name
const odd = { firstName: "Zoë ✓ ??>>", iat: 5, exp: 9 };
expect(JSON.stringify(s.tokenTimes(jwt(odd))) === '{"iat":5,"exp":9}', "a payload with non-ASCII text and base64url characters still reads", s.tokenTimes(jwt(odd)));
for (const [label, bad] of [
  ["undefined", undefined], ["null", null], ["empty", ""], ["a number", 5], ["an object", {}],
  ["no dots", "abc"], ["empty payload", "a..c"], ["payload not base64", "a.@@@.c"],
  ["payload not JSON", `a.${b64url("hello")}.c`], ["payload JSON array", `a.${b64url("[1,2]")}.c`],
  ["no exp", jwt({ iat: 1 })], ["no iat", jwt({ exp: 1 })],
  ["string dates", jwt({ iat: "1", exp: "2" })], ["null dates", jwt({ iat: null, exp: null })],
]) {
  expect(s.tokenTimes(bad) === null, `tokenTimes(${label}) is null, never a throw`, s.tokenTimes(bad));
  expect(s.shouldRenew(bad, NOW * 1000) === false, `${label} is never renewed`);
}

// --- when to renew --------------------------------------------------------------
const renew = (token) => s.shouldRenew(token, NOW * 1000);
expect(renew(aged(0)) === false, "a token issued just now is left alone");
expect(renew(aged(DAY - 1)) === false, "one second under a day old is left alone", renew(aged(DAY - 1)));
expect(renew(aged(DAY)) === true, "exactly a day old is renewed");
expect(renew(aged(3 * DAY)) === true, "three days old is renewed");
expect(renew(aged(7 * DAY - 60)) === true, "a minute before it expires is still renewed");
expect(renew(aged(7 * DAY)) === false, "a token that expires this very second is not renewed (the server would refuse it)");
expect(renew(aged(8 * DAY)) === false, "an expired token is left for the normal sign-in path");
expect(renew(aged(-3600)) === false, "a token from the future (clock skew) is not renewed");
expect(renew(aged(2 * DAY, 3 * DAY)) === true, "a shorter token (the last one before the 30-day end) is renewed too while it is valid");
expect(renew(aged(2 * DAY, 2 * DAY)) === false, "and not once it has expired");
expect(s.shouldRenew(aged(2 * DAY)) === false, "with the real clock, a token from 1.8 billion seconds ago has long expired");
expect(s.shouldRenew(jwt({ iat: Math.floor(Date.now() / 1000) - 2 * DAY, exp: Math.floor(Date.now() / 1000) + 5 * DAY })) === true, "with the real clock a 2-day-old token is renewed");

// --- storing the new token -------------------------------------------------------
expect(s.encodeLike('"old.token.value"', "new.token.value") === '"new.token.value"', "a JSON-encoded stored token is replaced by a JSON-encoded one");
expect(s.encodeLike("old.token.value", "new.token.value") === "new.token.value", "a bare stored token is replaced by a bare one");
expect(s.encodeLike(null, "new.token.value") === "new.token.value", "no stored token: stored bare");
expect(s.encodeLike("", "new.token.value") === "new.token.value", "an empty stored value: stored bare");
expect(s.encodeLike('"x"', 'a"b') === '"a\\"b"', "the JSON encoding is real JSON (quotes escaped), not string concatenation", s.encodeLike('"x"', 'a"b'));

if (problems.length) {
  console.error(`check-session: ${problems.length} problem(s)`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log("check-session: OK (token dates, renew boundary at one day, expiry, clock skew, unreadable tokens, storage encoding)");
