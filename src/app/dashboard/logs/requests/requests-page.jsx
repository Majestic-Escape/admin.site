"use client";
// API requests: the calls made to the platform's API (server.me
// middleware/requestLog.js). Successful reads are SAMPLED; errors, writes and
// slow calls are always kept (within a daily budget), so this is a place to
// find out what went wrong, not a traffic counter. Never holds a body, a
// query string or a token.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { fetchLogsSummary } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";
import { formatDuration, formatLogTime } from "@/lib/log-format";
import { DetailDialog, Field, FilterSelect, LogTableSkeleton, Mono, PeriodSelect, Pill, StatusPill, TimeCell, useDetail } from "../_components/log-ui";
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
const HEADERS = ["Time", "Method", "Route", "Status", "Duration", "Who", "IP", "Code"];
const COLUMNS = HEADERS.length;

export default function RequestsPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("requests", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, status, method, actor, traffic, slow, period } = list.filters;
  const { data: summary } = useQuery({ queryKey: queryKeys.adminLogsSummary, queryFn: fetchLogsSummary, ...LOGS });
  const detail = useDetail();
  const open = detail.shown;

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
          Calls to the platform API, newest first. No request bodies, query strings or tokens are stored. {note}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search route, IP, error code or user id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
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
                  <TableHead><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Method" sortKey="method" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Route" sortKey="route" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Status" sortKey="status" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Duration" sortKey="ms" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Who</TableHead>
                  <TableHead className="hidden lg:table-cell">IP</TableHead>
                  <TableHead className="hidden lg:table-cell">Code</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No requests match these filters." hint="Successful reads are sampled, so a quiet page is not proof nothing was called." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <TableRow key={r._id} data-testid="request-row">
                      <TimeCell value={r.at} label={`${r.method} ${r.route}`} onOpen={detail.show(r)} />
                      <TableCell><Mono className="font-semibold">{r.method}</Mono></TableCell>
                      <TableCell className="max-w-[16rem] sm:max-w-[28rem]"><Mono className="break-all" title={r.route}>{r.route}</Mono></TableCell>
                      <TableCell><StatusPill status={r.status} /></TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatDuration(r.ms)}</TableCell>
                      <TableCell className="hidden md:table-cell">{r.actorKind === "admin" ? <Pill tone="ok">Admin</Pill> : r.actorKind === "user" ? <Pill>User</Pill> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="hidden lg:table-cell"><Mono>{r.ip || "—"}</Mono>{r.internal ? <span className="ml-1 text-[11px] text-muted-foreground">internal</span> : null}</TableCell>
                      <TableCell className="hidden lg:table-cell">{r.code ? <Mono>{r.code}</Mono> : <span className="text-muted-foreground">—</span>}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="requests" />
          </>
        )}
      </CardContent>
      <DetailDialog open={!!detail.item} onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo} title={open ? `${open.method} ${open.status}` : ""} description={open ? formatLogTime(open.at).title : ""}>
        {open ? (
          <>
            <Field label="Route"><Mono className="break-all">{open.route}</Mono></Field>
            <Field label="Status"><StatusPill status={open.status} /></Field>
            <Field label="Duration">{formatDuration(open.ms)}</Field>
            <Field label="Error code">{open.code ? <Mono>{open.code}</Mono> : null}</Field>
            <Field label="Who">{open.actorKind === "anonymous" || !open.actorKind ? "Not signed in" : `${open.actorKind === "admin" ? "Admin" : "Guest or host"}${open.actorId ? ` · ${open.actorId}` : ""}`}</Field>
            <Field label="IP"><Mono>{open.ip}</Mono>{open.internal ? " (one of our own servers)" : ""}</Field>
            <Field label="User agent"><span className="break-all">{open.ua}</span></Field>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
