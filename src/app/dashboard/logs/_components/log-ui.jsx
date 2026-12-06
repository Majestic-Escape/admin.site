"use client";
// Building blocks shared by the four log screens: pills, the way into a row's
// details (a visible Details button, and the whole row), the record view
// (sections of labelled facts, with copy buttons and the raw JSON) and the
// loading skeleton. Plain text everywhere (React escapes it), so a hostile
// user-agent or route in a log row can only ever be displayed, never run.
import * as React from "react";
import { Check, ChevronLeft, ChevronRight, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PERIODS, formatLogTime } from "@/lib/log-format";

const TONES = {
  ok: "bg-green-100 text-green-800",
  warn: "bg-amber-100 text-amber-800",
  bad: "bg-red-100 text-red-800",
  muted: "bg-gray-100 text-gray-700",
};

export function Pill({ tone = "muted", children, title }) {
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone] || TONES.muted}`}>
      {children}
    </span>
  );
}

// 2xx green, 3xx grey, 4xx amber, 5xx red.
export function StatusPill({ status }) {
  const tone = status >= 500 ? "bad" : status >= 400 ? "warn" : status >= 300 ? "muted" : "ok";
  return <Pill tone={tone}>{Number.isFinite(status) ? status : "—"}</Pill>;
}

export function Mono({ children, className = "", title }) {
  return (
    <span title={title} className={`font-mono text-xs ${className}`}>
      {children}
    </span>
  );
}

// --- opening a row ---------------------------------------------------------------------------
// Which row is open, the button it was opened from (closing puts focus back there: the dialog has no trigger
// element of its own, so Radix cannot), and the way to the row before and after it on this page.
// `item` is the open row (null = closed); `shown` keeps the last one while the dialog fades out, so its content does not blank mid-animation.
export function useDetail(rows = []) {
  const [openId, setOpenId] = React.useState(null);
  const returnFocusTo = React.useRef(null);
  const last = React.useRef(null);
  const index = openId ? rows.findIndex((r) => r._id === openId) : -1;
  const item = index >= 0 ? rows[index] : openId ? last.current : null;
  if (item) last.current = item;
  const open = (row, button) => {
    returnFocusTo.current = button || null;
    setOpenId(row._id);
  };
  const go = (delta) => {
    const next = rows[index + delta];
    if (next) setOpenId(next._id);
  };
  return {
    item,
    shown: item || last.current,
    index,
    count: rows.length,
    hasPrev: index > 0,
    hasNext: index >= 0 && index < rows.length - 1,
    open,
    go,
    hide: () => setOpenId(null),
    returnFocusTo,
  };
}

// A row of a log table: click anywhere on it to open its details (the Details button is the way in for the keyboard and
// for screen readers). A click on a link or button inside the row, or while text is being selected to copy, does nothing here.
export function LogRow({ row, detail, testId, children }) {
  const onClick = (e) => {
    if (typeof window !== "undefined" && window.getSelection && String(window.getSelection()).length > 0) return;
    if (e.target.closest && e.target.closest("a, button, input, select, textarea, summary, [role='button'], [role='menuitem']")) return;
    detail.open(row, e.currentTarget.querySelector('[data-testid="log-open"]'));
  };
  return (
    <TableRow data-testid={testId} onClick={onClick} className="group cursor-pointer hover:bg-gray-50">
      {children}
    </TableRow>
  );
}

// The last cell of a row: the visible way into its details. It sticks to the right edge of the table, so it is on screen
// whatever the width (a table wider than the screen scrolls under it); on a phone it is an arrow, from sm up it says "Details".
const STICKY_END = "sticky right-0 z-[1] bg-white shadow-[-10px_0_8px_-8px_rgba(0,0,0,0.12)]";
export function DetailsCell({ detail, row, label }) {
  return (
    <TableCell className={`w-px whitespace-nowrap px-2 text-right group-hover:bg-gray-50 sm:px-4 ${STICKY_END}`}>
      <Button type="button" variant="outline" size="sm" className="h-8 w-8 gap-1 px-0 sm:w-auto sm:px-3 [&_svg]:size-3.5" data-testid="log-open" aria-label={`Open details: ${label}`} onClick={(e) => detail.open(row, e.currentTarget)}>
        <span className="hidden sm:inline">Details</span>
        <ChevronRight aria-hidden="true" />
      </Button>
    </TableCell>
  );
}
// the matching cell of the header row
export function DetailsHead() {
  return (
    <TableHead className={`w-px px-2 text-right sm:px-4 ${STICKY_END}`}>
      <span className="sr-only">Details</span>
    </TableHead>
  );
}

// The first cell of a row: when it happened (the exact instant is in the tooltip and in the details).
export function TimeCell({ value }) {
  const t = formatLogTime(value);
  return (
    <TableCell className="whitespace-nowrap px-2 sm:px-4">
      <span title={t.title} className="block text-sm font-medium text-gray-900">
        {t.day}
      </span>
      <span className="block text-xs text-muted-foreground">{t.time}</span>
    </TableCell>
  );
}

// "Last 24 hours" etc. The window is turned into a date when the request is made (lib/log-format.js periodStart).
export function PeriodSelect({ value, onChange }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-full md:w-[max(170px,10.625rem)] md:max-w-[calc(100vw-2rem)]" aria-label="Period" data-testid="filter-period">
        <SelectValue placeholder="Period" />
      </SelectTrigger>
      <SelectContent>
        {PERIODS.map((p) => (
          <SelectItem key={p.value} value={p.value}>
            {p.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// A filter dropdown: an "All" entry plus the options.
export function FilterSelect({ value, onChange, label, allLabel, options, className = "md:w-[max(150px,9.375rem)]", testId }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={`h-9 w-full md:max-w-[calc(100vw-2rem)] ${className}`} aria-label={label} data-testid={testId}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function LogTableSkeleton({ headers }) {
  return (
    <Table data-testid="log-skeleton">
      <TableHeader>
        <TableRow>
          {headers.map((h) => (
            <TableHead key={h}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...Array(6)].map((_, i) => (
          <TableRow key={i}>
            {headers.map((h) => (
              <TableCell key={h}>
                <Skeleton className="h-4 w-[70%] max-w-[160px]" />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// --- the record view -------------------------------------------------------------------------

// The clipboard API can refuse (no permission, the page is not focused) or never answer (a permission prompt): wait a moment, then
// fall back to the old select-and-copy. Resolves to whether the text was copied.
function legacyCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}
async function writeClipboard(text) {
  try {
    await Promise.race([navigator.clipboard.writeText(text), new Promise((_, reject) => setTimeout(() => reject(new Error("no answer")), 1200))]);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

// Copies `text`; with `children` it is a labelled button ("Copy JSON"), without it a small icon next to a value.
export function CopyButton({ text, label, children }) {
  const [state, setState] = React.useState(null); // null | "done" | "failed"
  const timer = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    const ok = await writeClipboard(text);
    setState(ok ? "done" : "failed");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(null), 2000);
  };
  const status = (
    <span className="sr-only" role="status" aria-live="polite">
      {state === "done" ? "Copied" : state === "failed" ? "Could not copy" : ""}
    </span>
  );
  if (children) {
    return (
      <Button type="button" variant="outline" size="sm" className="gap-1.5 [&_svg]:size-3.5" onClick={copy} data-testid="log-copy">
        {state === "done" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {state === "done" ? "Copied" : state === "failed" ? "Could not copy" : children}
        {status}
      </Button>
    );
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      title={state === "failed" ? "Could not copy: select the text and copy it yourself" : `Copy ${label}`}
      data-testid="log-copy"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen sm:h-6 sm:w-6"
    >
      {state === "done" ? <Check className="h-3.5 w-3.5 text-green-700" aria-hidden="true" /> : <Copy className={`h-3.5 w-3.5 ${state === "failed" ? "text-red-700" : ""}`} aria-hidden="true" />}
      {status}
    </button>
  );
}

// A value in a details list: optionally monospaced and with a copy button.
export function Value({ children, mono = false, copy, label }) {
  if (children === undefined || children === null || children === "") return null;
  return (
    <span className="inline-flex min-w-0 max-w-full items-start gap-1">
      <span className={`min-w-0 [overflow-wrap:anywhere] ${mono ? "font-mono text-xs" : ""}`}>{children}</span>
      {copy ? <CopyButton text={String(copy === true ? children : copy)} label={label || "value"} /> : null}
    </span>
  );
}

// Is there nothing to show in this node? Text, numbers and elements with content are something; so is anything else that is not
// a Value, a Mono or a plain element around nothing (those render nothing when they have no content).
function isEmptyNode(node) {
  if (node === undefined || node === null || node === false || node === "") return true;
  if (Array.isArray(node)) return node.every(isEmptyNode);
  if (React.isValidElement(node)) {
    if (node.type === React.Fragment || node.type === Value || node.type === Mono || typeof node.type === "string") return isEmptyNode(node.props.children);
    if (node.type === KeyValues) return !node.props.data || typeof node.props.data !== "object" || Object.keys(node.props.data).length === 0;
    if (node.type === Block) return node.props.value === undefined || node.props.value === null || node.props.value === "";
  }
  return false;
}

// One row of a details list: a label and a value (any node). Nothing is shown for a value that is not there.
// `wide` puts the value under its label, for blocks of text or JSON.
export function Field({ label, children, wide = false }) {
  if (isEmptyNode(children)) return null;
  return (
    <div className={wide ? "py-1.5 text-sm" : "grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-0.5 py-1.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]"}>
      <dt className={`text-muted-foreground ${wide ? "mb-1" : ""}`}>{label}</dt>
      <dd className="min-w-0 text-gray-900 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

// A titled group of facts (What, Who, Where, How, When, Result). A section with nothing to show is not shown.
export function Section({ id, title, children }) {
  const heading = `log-section-${id}`;
  return (
    <section aria-labelledby={heading} data-testid={`log-section-${id}`} className="[&:not(:has(dd))]:hidden">
      <h3 id={heading} className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      <dl className="mt-1 divide-y divide-gray-100">{children}</dl>
    </section>
  );
}

// A table of names and values (a query string, headers, the values filled into a mail).
export function KeyValues({ data }) {
  const entries = data && typeof data === "object" ? Object.entries(data) : [];
  if (!entries.length) return null;
  return (
    <div className="rounded-md bg-gray-50 p-2 text-xs" data-testid="log-keyvalues">
      {entries.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-2 py-0.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]">
          <span className="break-all font-mono text-muted-foreground">{k}</span>
          <span className="break-all font-mono text-gray-900">{v !== null && typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
        </div>
      ))}
    </div>
  );
}

// JSON or text that can be long: scrolls, and can be reached and scrolled with the keyboard.
export function Block({ value, label, pre = false }) {
  if (value === undefined || value === null || value === "") return null;
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return (
    <pre tabIndex={0} aria-label={label} className={`max-h-56 overflow-auto rounded-md bg-gray-50 p-3 text-xs text-gray-800 ${pre ? "whitespace-pre-wrap break-words" : ""}`}>
      {text}
    </pre>
  );
}

function RawRecord({ value, label }) {
  const text = React.useMemo(() => JSON.stringify(value, null, 2), [value]);
  return (
    <details className="rounded-md border border-gray-200" data-testid="log-detail-raw">
      <summary className="cursor-pointer select-none rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen">{label} (JSON)</summary>
      <div className="border-t border-gray-200 p-2">
        <pre tabIndex={0} aria-label={label} className="max-h-72 overflow-auto rounded bg-gray-50 p-3 text-xs text-gray-800" data-testid="log-detail-json">
          {text}
        </pre>
      </div>
    </details>
  );
}

function DetailNav({ nav, copyText }) {
  // aria-disabled, not disabled: disabling the focused button at the end of the list would drop keyboard focus out of the dialog
  const arrow = (dir, enabled, Icon, text) => (
    <Button type="button" variant="outline" size="sm" className="gap-1 [&_svg]:size-3.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50" aria-disabled={enabled ? undefined : true} onClick={() => enabled && nav.go(dir)} data-testid={`log-detail-${dir < 0 ? "prev" : "next"}`}>
      {dir < 0 ? <Icon aria-hidden="true" /> : null}
      {text}
      {dir > 0 ? <Icon aria-hidden="true" /> : null}
    </Button>
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-2" data-testid="log-detail-nav">
      <div className="flex items-center gap-2">
        {nav ? arrow(-1, nav.hasPrev, ChevronLeft, "Previous") : null}
        {nav && nav.index >= 0 ? (
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {nav.index + 1} of {nav.count}
          </span>
        ) : null}
        {nav ? arrow(1, nav.hasNext, ChevronRight, "Next") : null}
      </div>
      {copyText ? <CopyButton text={copyText}>Copy JSON</CopyButton> : null}
    </div>
  );
}

// The record of one log row. `children` are <Section>s; `raw` is the whole record as JSON (collapsed, with a copy button);
// `state` is { loading, error, onRetry } while the heavy part of the record is fetched; `nav` is useDetail() (previous / next).
export function DetailDialog({ open, onOpenChange, title, subtitle, badges, nav, state, raw, note, children, returnFocusTo }) {
  const copyText = React.useMemo(() => (raw === undefined || raw === null ? undefined : JSON.stringify(raw, null, 2)), [raw]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-2xl [&>*]:min-w-0"
        data-testid="log-detail"
        onCloseAutoFocus={(e) => {
          const back = returnFocusTo && returnFocusTo.current;
          if (back && document.contains(back)) {
            e.preventDefault();
            back.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-6 leading-snug [overflow-wrap:anywhere]">{title}</DialogTitle>
          <DialogDescription className={subtitle ? "" : "sr-only"}>{subtitle || "Every detail of this entry"}</DialogDescription>
        </DialogHeader>
        {badges ? <div className="flex flex-wrap items-center gap-2">{badges}</div> : null}
        {nav || copyText ? <DetailNav nav={nav} copyText={copyText} /> : null}
        {state && state.loading ? (
          <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="log-detail-loading">
            <RefreshCw className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            Loading the full record…
          </div>
        ) : null}
        {state && state.error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800" data-testid="log-detail-error">
            <span>Couldn&apos;t load the full record. What is shown below is all the list has.</span>
            <Button type="button" variant="outline" size="sm" className="bg-white" onClick={state.onRetry}>
              Try again
            </Button>
          </div>
        ) : null}
        <div className="space-y-4">{children}</div>
        {note ? (
          <p className="text-xs text-muted-foreground" data-testid="log-detail-note">
            {note}
          </p>
        ) : null}
        {copyText ? <RawRecord value={raw} label="Raw record" /> : null}
      </DialogContent>
    </Dialog>
  );
}
