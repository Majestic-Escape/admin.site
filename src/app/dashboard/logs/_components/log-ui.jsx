"use client";
// Small building blocks shared by the four log screens: pills, the time cell,
// the detail dialog and the loading skeleton. Plain text everywhere (React
// escapes it), so a hostile user-agent or route in a log row can only ever be
// displayed, never run.
import * as React from "react";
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

// Which row's details are open, and the button it was opened from: closing the dialog puts focus back there
// (the dialog has no trigger element of its own, so Radix cannot do it).
// `item` is the open row (null = closed); `shown` keeps the last one while the dialog fades out, so its content does not blank mid-animation.
export function useDetail() {
  const [item, setItem] = React.useState(null);
  const returnFocusTo = React.useRef(null);
  const last = React.useRef(null);
  if (item) last.current = item;
  const show = (row) => (button) => {
    returnFocusTo.current = button;
    setItem(row);
  };
  return { item, shown: item || last.current, show, hide: () => setItem(null), returnFocusTo };
}

// The first cell of a row: when it happened, and the way into its details (a real button, so the keyboard reaches it).
// onOpen receives the button.
export function TimeCell({ value, onOpen, label }) {
  const t = formatLogTime(value);
  return (
    <TableCell className="whitespace-nowrap">
      <button
        type="button"
        onClick={(e) => onOpen(e.currentTarget)}
        title={t.title}
        aria-label={`Open details: ${label || t.title}`}
        className="rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen"
        data-testid="log-open"
      >
        <span className="block text-sm font-medium text-gray-900">{t.day}</span>
        <span className="block text-xs text-muted-foreground">{t.time}</span>
      </button>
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

// One row of a details list: a label and a value (any node).
export function Field({ label, children }) {
  if (children === undefined || children === null || children === "") return null;
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-0.5 py-1.5 text-sm sm:grid-cols-[9rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-gray-900">{children}</dd>
    </div>
  );
}

// Details of one log row. `children` are <Field>s; `json` (optional) is shown raw below them.
export function DetailDialog({ open, onOpenChange, title, description, children, note, json, returnFocusTo }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] max-w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-xl"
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
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <dl className="divide-y divide-gray-100">{children}</dl>
        {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        {json !== undefined && json !== null ? (
          <pre className="max-h-64 overflow-auto rounded-md bg-gray-50 p-3 text-xs text-gray-800" data-testid="log-detail-json">
            {JSON.stringify(json, null, 2)}
          </pre>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
