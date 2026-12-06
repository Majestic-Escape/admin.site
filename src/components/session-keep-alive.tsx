"use client";

import { useEffect } from "react";
import { readAdminToken } from "@/lib/admin-token";
import { encodeLike, shouldRenew } from "@/lib/session-refresh";

// Renders nothing. While the dashboard is open it checks the stored admin token
// every half hour, when the tab comes back into view and when the network comes
// back. The check itself is local (decoding the token's own dates); only a
// token at least a day old makes one request, so an admin who keeps the portal
// open, or opens it at least weekly, is not signed out every 7 days. The server
// still ends every session 30 days after the original sign-in.

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
const CHECK_EVERY_MS = 30 * 60 * 1000;

let inFlight = false;
// A token the server would not renew: not asked again on every tab switch.
let declined: string | null = null;

async function renewIfDue() {
  if (inFlight) return;
  const sent = readAdminToken();
  if (!sent || sent === declined || !shouldRenew(sent)) return;
  inFlight = true;
  try {
    const res = await fetch(`${API_URL}/admin/refresh-token`, {
      method: "POST",
      headers: { Authorization: `Bearer ${sent}` },
    });
    // A refusal (expired, revoked, past the 30-day end) is left to the next
    // real request, which already sends the admin back to sign in.
    const body: { refreshed?: boolean; token?: unknown } = res.ok ? await res.json() : {};
    if (!body.refreshed || typeof body.token !== "string") {
      declined = sent; // also "nothing to do" (renewing switched off, or this clock is ahead of the server's)
      return;
    }
    // Another tab may have renewed first, or the admin signed out / into
    // another account while this request was in flight: only replace the
    // token that was sent.
    if (readAdminToken() !== sent) return;
    localStorage.setItem("token", encodeLike(localStorage.getItem("token"), body.token));
  } catch {
    // Offline or storage blocked: try again at the next check.
  } finally {
    inFlight = false;
  }
}

export function SessionKeepAlive() {
  useEffect(() => {
    void renewIfDue();
    const timer = window.setInterval(() => void renewIfDue(), CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void renewIfDue();
    };
    const onOnline = () => void renewIfDue();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  return null;
}
