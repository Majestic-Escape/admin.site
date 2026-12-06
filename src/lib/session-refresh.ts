// Keeping an admin signed in while they use the portal (pure helpers; the
// component that calls the API is components/session-keep-alive.tsx).
//
// The server issues a 7-day token. POST /admin/refresh-token swaps a token that
// is at least a day old for a fresh 7-day one, until 30 days after the original
// sign-in (ADMIN_SESSION_MAX_DAYS on the server). These helpers decide WHEN to
// ask, so a signed-in admin costs one tiny request a day and nothing else.

// Same as REFRESH_AFTER_SECONDS in the server's adminController: younger
// tokens are answered "nothing to do", so asking sooner would be wasted calls.
export const RENEW_AFTER_SECONDS = 24 * 60 * 60;

export interface TokenTimes {
  iat: number;
  exp: number;
}

// Issue and expiry times (seconds) read from the token's own payload. Only
// reads: whether the token is genuine is the server's call, and a token this
// cannot read is simply never renewed.
export function tokenTimes(token: string | null | undefined): TokenTimes | null {
  if (typeof token !== "string") return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const claims: unknown = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "=")));
    const { iat, exp } = claims as { iat?: unknown; exp?: unknown };
    return typeof iat === "number" && typeof exp === "number" && Number.isFinite(iat) && Number.isFinite(exp) ? { iat, exp } : null;
  } catch {
    return null;
  }
}

// True when the token is still valid but at least a day old. An expired token
// cannot be renewed (the server refuses it), so it is left for the normal
// "sign in again" path.
export function shouldRenew(token: string | null | undefined, nowMs: number = Date.now()): boolean {
  const t = tokenTimes(token);
  if (!t) return false;
  const now = nowMs / 1000;
  return t.exp > now && now - t.iat >= RENEW_AFTER_SECONDS;
}

// Store the renewed token the way the old one was stored: the sign-in forms
// JSON-encode it, a few older paths keep it bare, and every reader tolerates
// both, but one admin should not end up with a mix.
export function encodeLike(storedRaw: string | null, token: string): string {
  return storedRaw && storedRaw.startsWith('"') ? JSON.stringify(token) : token;
}
