"use client";

// Website sections: which optional sections the customer site shows
// (server.me services/siteSections.js). Off = the tab is gone from the site's
// header and the section's pages answer "Not Found" (and leave sitemap.xml),
// so typing the address doesn't reach them either. Same
// optimistic-then-trust-the-server pattern as the chat switches above.
//
// Every save asks the site to refresh at once. If the site didn't confirm,
// the change still applies within a day; "Retry" saves the same value again,
// which re-sends the refresh.

import { useCallback, useEffect, useRef, useState } from "react";
import { Compass, ConciergeBell, Loader2, AlertCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { fetchSiteSections, updateSiteSections } from "@/lib/admin-api";

const SECTIONS = [
  {
    key: "experiences",
    Icon: Compass,
    title: "Experiences tab",
    description: "The Experiences tab in the website header and its pages (/experiences, /experience).",
    onTitle: "Experiences is ON.",
    onText: "Visitors see the Experiences tab and can open its pages.",
    offTitle: "Experiences is OFF.",
    offText: "The tab is hidden and its pages show “Not Found”, even if someone types the address.",
    toastOn: "Experiences turned ON. It's back on the website.",
    toastOff: "Experiences turned OFF. It's hidden on the website.",
  },
  {
    key: "services",
    Icon: ConciergeBell,
    title: "Services tab",
    description: "The Services tab in the website header and its page (/services). Keep it off until you offer services.",
    onTitle: "Services is ON.",
    onText: "Visitors see the Services tab and can open its page.",
    offTitle: "Services is OFF.",
    offText: "The tab is hidden and its page shows “Not Found”, even if someone types the address.",
    toastOn: "Services turned ON. It's back on the website.",
    toastOff: "Services turned OFF. It's hidden on the website.",
  },
];

export function SiteSectionSwitches() {
  const [sections, setSections] = useState(null); // null = still loading
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(null); // key being saved
  // refs, not state: a toast's Retry calls save() from an older render
  const savingRef = useRef(null);
  const sectionsRef = useRef(null);
  sectionsRef.current = sections;

  const load = useCallback(async () => {
    try {
      const data = await fetchSiteSections();
      setSections(data.sections);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err.status === 403
          ? "Only admin accounts can change this setting."
          : `Couldn't load the website sections (${err.message}). Nothing was changed.`
      );
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(section, next) {
    if (savingRef.current !== null || !sectionsRef.current) return; // one save at a time
    const previous = sectionsRef.current[section.key];
    savingRef.current = section.key;
    setSections((s) => ({ ...s, [section.key]: next })); // optimistic
    setSaving(section.key);
    try {
      const res = await updateSiteSections({ [section.key]: next });
      setSections(res.sections); // trust the server's answer over our guess
      if (res.notified?.site === "ok") {
        toast.success(next ? section.toastOn : section.toastOff);
      } else {
        toast.warning("Saved, but the website didn't confirm the update. It applies within a day, or retry now.", {
          action: { label: "Retry", onClick: () => save(section, next) },
        });
      }
    } catch (err) {
      setSections((s) => ({ ...s, [section.key]: previous })); // roll back
      // Retry saves the intended value again: it applies it, or (if this save
      // did land after all) re-sends the website refresh
      toast.error(`Couldn't update the setting: ${err.message}`, {
        action: { label: "Retry", onClick: () => save(section, next) },
      });
      load(); // a failed save may still have landed: show what the server has
    } finally {
      savingRef.current = null;
      setSaving(null);
    }
  }

  return SECTIONS.map((section) => {
    const { key, Icon } = section;
    const enabled = sections ? sections[key] : null;
    const loading = enabled === null && !loadError;
    const busy = loading || saving === key;
    return (
      <div key={key} className="bg-white shadow-md rounded-lg overflow-hidden" data-testid={`${key}-section-card`}>
        <div className="p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex w-10 h-10 shrink-0 rounded-full bg-primaryGreen/10 text-primaryGreen items-center justify-center">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 id={`${key}-section-title`} className="text-lg font-medium text-gray-900">{section.title}</h2>
                  <p id={`${key}-section-description`} className="text-sm text-gray-600 mt-1">{section.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0 pt-1">
                  {busy && <Loader2 className="w-4 h-4 animate-spin text-gray-400" aria-hidden="true" />}
                  {/* While a save runs the switches are only marked busy
                      (aria-disabled), not disabled: disabling the focused
                      switch would drop keyboard focus to the page. */}
                  <Switch
                    checked={!!enabled}
                    onCheckedChange={(next) => save(section, next)}
                    disabled={loading || !!loadError}
                    aria-disabled={saving !== null || undefined}
                    className="aria-disabled:cursor-wait aria-disabled:opacity-50"
                    aria-labelledby={`${key}-section-title`}
                    aria-describedby={`${key}-section-description`}
                    data-testid={`${key}-section-switch`}
                  />
                </div>
              </div>

              {loadError ? (
                <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p>{loadError}</p>
                    <button
                      type="button"
                      onClick={load}
                      className="mt-1 rounded-sm font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              ) : loading ? (
                <p className="mt-4 text-sm text-gray-500">Checking current status…</p>
              ) : enabled ? (
                <div
                  key="on"
                  className="me-fade-in mt-4 flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800"
                >
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <p>
                    <span className="font-medium">{section.onTitle}</span> {section.onText}
                  </p>
                </div>
              ) : (
                <div
                  key="off"
                  className="me-fade-in mt-4 flex items-start gap-2 rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700"
                >
                  <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <p>
                    <span className="font-medium">{section.offTitle}</span> {section.offText}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  });
}
