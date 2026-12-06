"use client";

// Platform emails: one switch for every email the platform sends (server.me
// services/emailControl.js). Brevo's free plan has a daily limit and every
// mail counts toward it, so the switch is the way to stop the spend.
//
// While emails are OFF the platform drops mail (it is NOT saved for later, so
// nothing is released when you switch back on). Admin sign-in codes are always
// sent, so you can always get back in to switch emails on. Guest and host
// sign-in codes keep going unless you untick the box. Turning anything off asks
// first: it stops booking confirmations, or stops guests and hosts signing in.
// Same optimistic-then-trust-the-server pattern as the other switches.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Mail, MailX, ShieldCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { fetchEmailControl, updateEmailControl } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { formatLogTime } from "@/lib/log-format";

const CONFIRMS = {
  off: {
    title: "Switch platform emails off?",
    body: "Booking confirmations, host and admin alerts and notices will stop. They are dropped, not saved for later, so they will not be sent when you switch emails back on. Admin sign-in codes are always sent.",
    action: "Switch emails off",
  },
  codes: {
    title: "Stop guest and host sign-in codes too?",
    body: "Guests and hosts will not be able to sign in until you switch this back on. Admin sign-in codes still work, so you can come back here.",
    action: "Stop sign-in codes",
  },
};

export function EmailControls() {
  const queryClient = useQueryClient();
  const [state, setState] = useState(null); // { control, updatedAt }; null = still loading
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null); // { kind: "off" | "codes", patch }
  // refs, not state: a toast's Retry calls save() from an older render
  const savingRef = useRef(false);
  const stateRef = useRef(null);
  stateRef.current = state;

  // afterFailedSave: the change that just failed may still have landed, so "nothing was changed" would be untrue
  const load = useCallback(async (afterFailedSave = false) => {
    try {
      const data = await fetchEmailControl();
      setState({ control: data.control, updatedAt: data.updatedAt });
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err.status === 403
          ? "Only admin accounts can change this setting."
          : afterFailedSave === true
            ? `Couldn't confirm the current setting (${err.message}). Your last change may or may not have been saved: check it again.`
            : `Couldn't load the email setting (${err.message}). Nothing was changed.`,
      );
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function save(patch) {
    if (savingRef.current || !stateRef.current) return; // one save at a time
    const previous = stateRef.current;
    savingRef.current = true;
    setSaving(true);
    setState({ ...previous, control: { ...previous.control, ...patch } }); // optimistic
    try {
      const res = await updateEmailControl(patch);
      setState({ control: res.control, updatedAt: res.updatedAt }); // trust the server's answer over our guess
      // the email log screen shows a banner while emails are off: let it re-read
      queryClient.invalidateQueries({ queryKey: queryKeys.emailControl });
      toast.success(
        res.control.enabled
          ? "Emails turned ON. The platform sends mail as usual."
          : res.control.keepSignInCodes
            ? "Emails turned OFF. Sign-in codes are still sent."
            : "Emails turned OFF, including guest and host sign-in codes.",
      );
    } catch (err) {
      setState(previous); // roll back
      toast.error(`Couldn't update the setting: ${err.message}`, { action: { label: "Retry", onClick: () => save(patch) } });
      load(true); // a failed save may still have landed: show what the server has
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const control = state ? state.control : null;
  const loading = control === null && !loadError;
  const busy = loading || saving;

  const onSwitch = (next) => (next ? save({ enabled: true }) : setConfirm({ kind: "off", patch: { enabled: false } }));
  const onKeepCodes = (keep) => (keep ? save({ keepSignInCodes: true }) : setConfirm({ kind: "codes", patch: { keepSignInCodes: false } }));
  const when = state && state.updatedAt ? formatLogTime(state.updatedAt).title : null;

  return (
    <div className="bg-white shadow-md rounded-lg overflow-hidden" data-testid="email-control-card">
      <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="hidden sm:flex w-10 h-10 shrink-0 rounded-full bg-primaryGreen/10 text-primaryGreen items-center justify-center">
            {control && !control.enabled ? <MailX className="w-5 h-5" aria-hidden="true" /> : <Mail className="w-5 h-5" aria-hidden="true" />}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 id="email-control-title" className="text-lg font-medium text-gray-900">Platform emails</h2>
                <p id="email-control-description" className="text-sm text-gray-600 mt-1">
                  Every email the platform sends (booking confirmations, alerts, notices, sign-in codes) uses your mail provider&apos;s daily allowance. Turn emails off to stop that spend.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 pt-1">
                {busy && <Loader2 className="w-4 h-4 animate-spin text-gray-400 motion-reduce:animate-none" aria-hidden="true" />}
                {/* While a save runs the switch is only marked busy (aria-disabled), not disabled: disabling the focused switch would drop keyboard focus to the page. */}
                <Switch
                  checked={!!(control && control.enabled)}
                  onCheckedChange={onSwitch}
                  disabled={loading || !!loadError}
                  aria-disabled={saving || undefined}
                  className="aria-disabled:cursor-wait aria-disabled:opacity-50"
                  aria-labelledby="email-control-title"
                  aria-describedby="email-control-description"
                  data-testid="email-control-switch"
                />
              </div>
            </div>

            {loadError ? (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p>{loadError}</p>
                  <button type="button" onClick={() => load()} className="mt-1 rounded-sm font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen">
                    Retry
                  </button>
                </div>
              </div>
            ) : loading ? (
              <p className="mt-4 text-sm text-gray-500">Checking current status…</p>
            ) : control.enabled ? (
              <div key="on" className="me-fade-in mt-4 flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800" data-testid="email-control-status">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  <span className="font-medium">Emails are ON.</span> The platform sends every email as usual.
                </p>
              </div>
            ) : (
              <div key={control.keepSignInCodes ? "off-codes" : "off-all"} className={`me-fade-in mt-4 flex items-start gap-2 rounded-md border p-3 text-sm ${control.keepSignInCodes ? "border-amber-200 bg-amber-50 text-amber-800" : "border-red-200 bg-red-50 text-red-800"}`} data-testid="email-control-status">
                <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <p>
                  <span className="font-medium">Emails are OFF.</span>{" "}
                  {control.keepSignInCodes
                    ? "Booking mail, alerts and notices are blocked. Guest and host sign-in codes are still sent."
                    : "Everything is blocked, including guest and host sign-in codes: only admins can sign in."}{" "}
                  Blocked mail is not saved for later.
                </p>
              </div>
            )}

            {control && !control.enabled ? (
              <div className="me-fade-in mt-3 flex items-start gap-3 rounded-md border border-gray-200 bg-gray-50 p-3">
                <Checkbox
                  id="email-keep-codes"
                  checked={control.keepSignInCodes}
                  onCheckedChange={(v) => onKeepCodes(v === true)}
                  aria-disabled={saving || undefined}
                  className="mt-0.5"
                  data-testid="email-keep-codes"
                />
                <div className="min-w-0">
                  <label htmlFor="email-keep-codes" className="text-sm font-medium text-gray-900">Keep guest and host sign-in codes</label>
                  <p className="text-xs text-gray-600">Recommended. Without them nobody but an admin can sign in.</p>
                </div>
              </div>
            ) : null}

            {control ? (
              <p className="mt-3 text-xs text-gray-500">
                Admin sign-in codes are always sent. {when ? `Last changed ${when}. ` : ""}
                <Link href="/dashboard/logs/emails" className="font-medium text-primaryGreen underline underline-offset-2">See what was sent or blocked</Link>
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm ? CONFIRMS[confirm.kind].title : ""}</AlertDialogTitle>
            <AlertDialogDescription>{confirm ? CONFIRMS[confirm.kind].body : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep as it is</AlertDialogCancel>
            <Button
              type="button"
              className="bg-red-600 text-white hover:bg-red-700"
              data-testid="email-control-confirm"
              onClick={() => {
                const patch = confirm.patch;
                setConfirm(null);
                save(patch);
              }}
            >
              {confirm ? CONFIRMS[confirm.kind].action : ""}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
