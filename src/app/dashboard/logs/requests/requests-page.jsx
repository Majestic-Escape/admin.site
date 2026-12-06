"use client";
// API requests: the calls made to the platform's API (server.me
// middleware/requestLog.js). Successful reads are SAMPLED; errors, writes and
// slow calls are always kept (within a daily budget), so this is a place to
// find out what went wrong, not a traffic counter. A row keeps the whole call:
// what was asked (path, query, body of a write), who asked, from where and on
// what device, and what the server answered. Passwords, sign-in codes, tokens
// and card or bank numbers are never stored (server.me services/logCapture.js).
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { fetchLogsSummary } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";
import { formatBytes, formatDuration, formatExactTime, statusText } from "@/lib/log-format";
import { Block, DetailDialog, DetailsCell, DetailsHead, Field, FilterSelect, KeyValues, LogRow, LogTableSkeleton, Mono, PeriodSelect, Pill, Section, StatusPill, TimeCell, Value, useDetail } from "../_components/log-ui";
import { AddressFields, DeviceFields, LogLink, PersonFields, WhenFields, WhereCell, WhoCell, logHref } from "../_components/log-parts";
import { useLogDetail } from "../_components/use-log-detail";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", status: "all", method: "all", actor: "all", traffic: "all", slow: "all", period: "24h" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.status !== "all") p.set("status", f.status);
  if (f.method !== "all") p.set("method", f.method);
  if (f.actor !== "all") p.set("actor", f.actor);
  if (f.traffic !== "all") p.set("traffic", f.traffic);
  if (f.slow === "slow") p.set("minMs", "1000");
}
const HEADERS = ["Time", "Request", "Status", "Duration", "Who", "Where", "Result", "Details"];
const COLUMNS = HEADERS.length;

const MethodTag = ({ method }) => <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-gray-700">{method}</span>;
// headers the record view shows on their own line; the rest are listed under "Other headers"
const SHOWN_HEADERS = new Set(["accept-language", "content-type", "content-length", "accept", "origin", "referer"]);
const others = (headers) => {
  const rest = Object.fromEntries(Object.entries(headers || {}).filter(([k]) => !SHOWN_HEADERS.has(k)));
  return Object.keys(rest).length ? rest : undefined;
};

function CausedBy({ related, rid }) {
  if (!related) return null;
  const { emails = [], audit = [], webhooks = [] } = related;
  return (
    <Section id="caused" title="Caused by this call">
      <Field label="Mail sent" wide>
        {emails.length ? (
          <>
            <ul className="list-disc space-y-0.5 pl-5">
              {emails.map((m) => (
                <li key={m._id}>
                  {m.to} <span className="text-muted-foreground">({m.status})</span>
                </li>
              ))}
            </ul>
            <LogLink href={logHref("emails", rid)}>Open in Emails</LogLink>
          </>
        ) : null}
      </Field>
      <Field label="Admin changes" wide>
        {audit.length ? (
          <>
            <ul className="list-disc space-y-0.5 pl-5">
              {audit.map((a) => (
                <li key={a._id}>
                  <Mono>{a.action}</Mono>
                </li>
              ))}
            </ul>
            <LogLink href={logHref("audit", rid)}>Open in Audit</LogLink>
          </>
        ) : null}
      </Field>
      <Field label="Webhooks" wide>
        {webhooks.length ? (
          <>
            <ul className="list-disc space-y-0.5 pl-5">
              {webhooks.map((w) => (
                <li key={w._id}>
                  <Mono>{w.event || "not read"}</Mono> <span className="text-muted-foreground">({w.outcome})</span>
                </li>
              ))}
            </ul>
            <LogLink href={logHref("webhooks", rid)}>Open in Webhooks</LogLink>
          </>
        ) : null}
      </Field>
    </Section>
  );
}

export default function RequestsPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("requests", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, status, method, actor, traffic, slow, period } = list.filters;
  const { data: summary } = useQuery({ queryKey: queryKeys.adminLogsSummary, queryFn: fetchLogsSummary, ...LOGS });
  const detail = useDetail(rows);
  const open = detail.shown;
  // the list has what a table row needs; the whole record (body, answer, headers, what it caused) is fetched for the open row
  const full = useLogDetail("requests", detail.shown && detail.shown._id);
  const d = open ? (full.data && full.data._id === open._id ? { ...open, ...full.data } : open) : null;
  const headers = (d && d.headers) || {};
  const isWrite = d && d.method !== "GET" && d.method !== "HEAD";

  const sample = summary?.requestLog?.sample;
  const note = !summary
    ? null
    : !summary.requestLog.enabled
      ? "Request logging is switched off on this server (REQUEST_LOG=off), so nothing new is recorded."
      : sample >= 1
        ? `Successful reads are all recorded (sampling is off); errors, writes and slow calls are always kept. Rows are deleted after ${summary.retentionDays.requests} days.`
        : `Successful reads are sampled (about 1 in ${Math.max(1, Math.round(1 / (sample || 1)))}); errors, writes and slow calls are always kept. Rows are deleted after ${summary.retentionDays.requests} days.`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">API requests</CardTitle>
        <CardDescription>
          Calls to the platform API, newest first. Open a row for the whole call: what was asked, who asked, from where and on what device, and what came back. Passwords, sign-in codes, tokens and card or bank numbers are never stored. {note}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search path, IP, request id, message, error code or person" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
          <PeriodSelect value={period} onChange={(v) => list.setFilter("period", v)} />
          <FilterSelect value={status} onChange={(v) => list.setFilter("status", v)} label="Status" allLabel="All statuses" testId="filter-status" options={[{ value: "2xx", label: "2xx OK" }, { value: "4xx", label: "4xx client errors" }, { value: "5xx", label: "5xx server errors" }, { value: "404", label: "404 not found" }, { value: "429", label: "429 rate limited" }]} />
          <FilterSelect value={method} onChange={(v) => list.setFilter("method", v)} label="Method" allLabel="All methods" testId="filter-method" className="md:w-[max(130px,8.125rem)]" options={["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => ({ value: m, label: m }))} />
          <FilterSelect value={actor} onChange={(v) => list.setFilter("actor", v)} label="Who" allLabel="Anyone" testId="filter-actor" className="md:w-[max(130px,8.125rem)]" options={[{ value: "admin", label: "Admins" }, { value: "user", label: "Guests and hosts" }, { value: "anonymous", label: "Not signed in" }]} />
          <FilterSelect value={traffic} onChange={(v) => list.setFilter("traffic", v)} label="Traffic" allLabel="All traffic" testId="filter-traffic" options={[{ value: "public", label: "Public only" }, { value: "internal", label: "Our own servers" }]} />
          <FilterSelect value={slow} onChange={(v) => list.setFilter("slow", v)} label="Speed" allLabel="Any speed" testId="filter-slow" className="md:w-[max(130px,8.125rem)]" options={[{ value: "slow", label: "Slow (1 s +)" }]} />
        </DataTableToolbar>
        {loading ? (
          <LogTableSkeleton headers={HEADERS} />
        ) : (
          <>
            <Table data-testid="requests-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Request" sortKey="route" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Status" sortKey="status" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Duration" sortKey="ms" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Who</TableHead>
                  <TableHead className="hidden lg:table-cell">Where</TableHead>
                  <TableHead className="hidden xl:table-cell">Result</TableHead>
                  <DetailsHead />
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No requests match these filters." hint="Successful reads are sampled, so a quiet page is not proof nothing was called." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <LogRow key={r._id} row={r} detail={detail} testId="request-row">
                      <TimeCell value={r.at} />
                      <TableCell className="max-w-[10rem] px-2 sm:max-w-[16rem] sm:px-4 xl:max-w-[22rem]">
                        <span className="flex items-start gap-2">
                          <MethodTag method={r.method} />
                          <Mono className="min-w-0 break-all text-gray-900" title={r.path || r.route}>{r.path || r.route}</Mono>
                        </span>
                        {r.path && r.route && r.path !== r.route ? <Mono className="mt-0.5 block break-all text-muted-foreground">{r.route}</Mono> : null}
                        <span className="mt-1 flex items-center gap-2 sm:hidden">
                          <StatusPill status={r.status} />
                          <span className="text-xs text-muted-foreground">{formatDuration(r.ms)}</span>
                        </span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell"><StatusPill status={r.status} /></TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDuration(r.ms)}</TableCell>
                      <TableCell className="hidden max-w-[12rem] md:table-cell"><WhoCell actor={r.actor} /></TableCell>
                      <TableCell className="hidden lg:table-cell"><WhereCell ip={r.ip} country={r.country} internal={r.internal} /></TableCell>
                      <TableCell className="hidden max-w-[16rem] xl:table-cell">
                        {r.code ? <Mono className="block break-all">{r.code}</Mono> : null}
                        {r.message ? <span className="line-clamp-2 break-words text-xs text-muted-foreground" title={r.message}>{r.message}</span> : null}
                        {!r.code && !r.message ? <span className="text-muted-foreground">—</span> : null}
                      </TableCell>
                      <DetailsCell detail={detail} row={r} label={`${r.method} ${r.path || r.route}`} />
                    </LogRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="requests" />
          </>
        )}
      </CardContent>
      <DetailDialog
        open={!!detail.item}
        onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo}
        nav={detail}
        title={d ? `${d.method} ${d.path || d.route}` : ""}
        subtitle={d ? formatExactTime(d.at) : ""}
        badges={d ? (<><StatusPill status={d.status} /><span className="text-sm text-gray-700">{statusText(d.status)}</span><span className="text-sm text-muted-foreground">{formatDuration(d.ms)}</span></>) : null}
        state={{ loading: !!detail.item && full.isPending, error: !!detail.item && full.isError, onRetry: full.refetch }}
        raw={d || undefined}
        note="IPv6 addresses are kept as their /64 network. A body is kept for writes only, cut to a safe size, with secrets hidden."
      >
        {d ? (
          <>
            <Section id="what" title="What was asked">
              <Field label="Request"><Value mono copy label="request">{`${d.method} ${d.path || d.route}`}</Value></Field>
              <Field label="Route pattern">{d.path && d.route && d.path !== d.route ? <Mono className="break-all">{d.route}</Mono> : null}</Field>
              <Field label="Query string" wide>{d.query ? <KeyValues data={d.query} /> : null}</Field>
              <Field label="Body sent" wide>
                {d.body !== undefined && d.body !== null ? (
                  <>
                    <Block value={d.body} label="Body sent" />
                    {d.bodyHidden ? <p className="mt-1 text-xs text-muted-foreground">Sign-in, payment, KYC and bank calls keep only names, emails and ids. Everything else is hidden.</p> : null}
                  </>
                ) : isWrite && full.data ? (
                  <span className="text-muted-foreground">No body was recorded.</span>
                ) : null}
              </Field>
              <Field label="Size sent">{d.reqBytes !== undefined ? formatBytes(d.reqBytes) : null}</Field>
            </Section>
            <Section id="result" title="What came back">
              <Field label="Status"><span className="inline-flex items-center gap-2"><StatusPill status={d.status} />{statusText(d.status)}</span></Field>
              <Field label="Error code">{d.code ? <Mono>{d.code}</Mono> : null}</Field>
              <Field label="Message">{d.message}</Field>
              <Field label="Reply" wide>{d.reply ? <Block value={d.reply} label="Reply" /> : null}</Field>
              <Field label="Error" wide>
                {d.err ? (
                  <>
                    <p className="text-sm font-medium text-red-800">{[d.err.name, d.err.message].filter(Boolean).join(": ")}</p>
                    {d.err.stack && d.err.stack.length ? <Block value={d.err.stack.join("\n")} label="Stack of the error" pre /> : null}
                  </>
                ) : null}
              </Field>
              <Field label="Size sent back">{d.resBytes !== undefined ? formatBytes(d.resBytes) : null}</Field>
              <Field label="Took">{formatDuration(d.ms)}{d.ms >= 1000 ? <> <Pill tone="warn">slow</Pill></> : null}</Field>
            </Section>
            <Section id="who" title="Who made the call">
              <PersonFields actor={d.actor} />
            </Section>
            <Section id="where" title="Where it came from">
              <AddressFields ip={d.ip} internal={d.internal} country={d.country} ray={d.ray} />
              <Field label="Page it came from">{headers.referer ? <Value mono copy label="page">{headers.referer}</Value> : null}</Field>
              <Field label="Site (origin)">{headers.origin ? <Mono className="break-all">{headers.origin}</Mono> : null}</Field>
              <Field label="Address called"><Mono className="break-all">{d.host}</Mono></Field>
              <Field label="Handled by"><Mono>{d.server}</Mono></Field>
            </Section>
            <Section id="how" title="How">
              <DeviceFields ua={d.ua} />
              <Field label="Language">{headers["accept-language"]}</Field>
              <Field label="Sent as">{headers["content-type"] ? <Mono>{headers["content-type"]}</Mono> : null}</Field>
              <Field label="Accepts">{headers.accept ? <Mono className="break-all">{headers.accept}</Mono> : null}</Field>
              <Field label="Other headers" wide>{others(headers) ? <KeyValues data={others(headers)} /> : null}</Field>
              <Field label="Request id"><Value mono copy label="request id">{d.rid}</Value></Field>
            </Section>
            <Section id="when" title="When">
              <WhenFields at={d.at} />
            </Section>
            <CausedBy related={full.data && full.data._id === d._id ? full.data.related : undefined} rid={d.rid} />
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
