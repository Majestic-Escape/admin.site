"use client";
// Audit: the trail of what admins (and scheduled maintenance) changed (server.me
// models/AdminAuditLog.js). Rows are written in the same transaction as the
// change itself and are never deleted. A row says who, what and to what (by
// name, not only by id), exactly which values changed (before and after), and
// where and how it was done: address, country, device, the call and its id.
// Never document contents or KYC document bytes.
import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { ACTION_LABELS, actionLabel, changeLines, formatChangeValue, formatExactTime, humanField } from "@/lib/log-format";
import { DetailDialog, DetailsCell, DetailsHead, Field, FilterSelect, KeyValues, LogRow, LogTableSkeleton, Mono, PeriodSelect, Pill, Section, TimeCell, Value, useDetail } from "../_components/log-ui";
import { AddressFields, DeviceFields, LogLink, PersonFields, WhenFields, WhereCell, WhoCell, logHref } from "../_components/log-parts";
import { useLogDetail } from "../_components/use-log-detail";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", action: "all", actorKind: "all", period: "30d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.action !== "all") p.set("action", f.action);
  if (f.actorKind !== "all") p.set("actorKind", f.actorKind);
}
const HEADERS = ["Time", "Action", "By", "Target", "What changed", "Where", "Details"];
const COLUMNS = HEADERS.length;

const targetText = (t) => [t && t.type, t && (t.label || t.key || t.id)].filter(Boolean).join(" · ");

// the before and after of every value that changed
function ChangesTable({ changes }) {
  if (!changes || !changes.length) return null;
  return (
    <div className="overflow-x-auto rounded-md border border-gray-200" data-testid="audit-changes">
      <table className="w-full text-xs">
        <thead className="bg-gray-50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className="px-2 py-1.5 font-medium">Field</th>
            <th scope="col" className="px-2 py-1.5 font-medium">Before</th>
            <th scope="col" className="px-2 py-1.5 font-medium">After</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {changes.map((c) => (
            <tr key={c.field}>
              <th scope="row" className="px-2 py-1.5 text-left align-top font-medium text-gray-900" title={c.field}>{humanField(c.field)}</th>
              <td className="break-words px-2 py-1.5 align-top font-mono text-red-800">{formatChangeValue(c.from)}</td>
              <td className="break-words px-2 py-1.5 align-top font-mono text-green-800">{formatChangeValue(c.to)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("audit", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, action, actorKind, period } = list.filters;
  const detail = useDetail(rows);
  const open = detail.shown;
  // the call behind the entry is fetched for the open row only (everything else is already in the list)
  const full = useLogDetail("audit", detail.shown && detail.shown._id);
  const d = open ? (full.data && full.data._id === open._id ? { ...open, ...full.data } : open) : null;
  const target = (d && d.target) || {};
  const facts = d && d.info && d.info.length ? Object.fromEntries(d.info.map((i) => [i.field, i.value])) : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Audit</CardTitle>
        <CardDescription>
          Who changed what, newest first. Each row is written in the same step as the change itself and is kept for good. Open a row to see exactly which values changed, and where and how it was done. Only some admin actions are recorded (renames, listing deletes, KYC document access, the homepage banner, website sections, the email switch and refunds).
        </CardDescription>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search a person, an id, a setting, an address or a request id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
          <PeriodSelect value={period} onChange={(v) => list.setFilter("period", v)} />
          <FilterSelect value={action} onChange={(v) => list.setFilter("action", v)} label="Action" allLabel="All actions" testId="filter-action" className="md:w-[max(230px,14.375rem)]" options={Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))} />
          <FilterSelect value={actorKind} onChange={(v) => list.setFilter("actorKind", v)} label="By" allLabel="Anyone" testId="filter-actor-kind" options={[{ value: "admin", label: "Admins" }, { value: "system", label: "Scheduled tasks" }]} />
        </DataTableToolbar>
        {loading ? (
          <LogTableSkeleton headers={HEADERS} />
        ) : (
          <>
            <Table data-testid="audit-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Action" sortKey="action" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell">By</TableHead>
                  <TableHead className="hidden md:table-cell">Target</TableHead>
                  <TableHead className="hidden lg:table-cell">What changed</TableHead>
                  <TableHead className="hidden xl:table-cell">Where</TableHead>
                  <DetailsHead />
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No audit entries match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <LogRow key={r._id} row={r} detail={detail} testId="audit-row">
                      <TimeCell value={r.at} />
                      <TableCell className="max-w-[11rem] px-2 sm:max-w-none sm:px-4">
                        <span className="block text-sm font-medium text-gray-900">{actionLabel(r.action)}</span>
                        <Mono className="break-all text-muted-foreground">{r.action}</Mono>
                        <span className="mt-1 block sm:hidden"><WhoCell actor={r.actor} /></span>
                      </TableCell>
                      <TableCell className="hidden max-w-[14rem] sm:table-cell"><WhoCell actor={r.actor} /></TableCell>
                      <TableCell className="hidden max-w-[18rem] break-words text-sm text-gray-700 md:table-cell">{targetText(r.target) || "—"}</TableCell>
                      <TableCell className="hidden max-w-[20rem] lg:table-cell">
                        {r.changes && r.changes.length ? changeLines(r.changes, 2).map((line) => <span key={line} className="block break-words font-mono text-xs text-gray-700">{line}</span>) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell"><WhereCell ip={r.ip} country={r.country} /></TableCell>
                      <DetailsCell detail={detail} row={r} label={actionLabel(r.action)} />
                    </LogRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="entries" />
          </>
        )}
      </CardContent>
      <DetailDialog
        open={!!detail.item}
        onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo}
        nav={detail}
        title={d ? actionLabel(d.action) : ""}
        subtitle={d ? formatExactTime(d.at) : ""}
        badges={d ? <Pill>{d.action}</Pill> : null}
        state={{ loading: !!detail.item && full.isPending, error: !!detail.item && full.isError, onRetry: full.refetch }}
        raw={d || undefined}
        note="Audit entries are kept for good. IPv6 addresses are kept as their /64 network. Entries made by a scheduled task have no address or device."
      >
        {d ? (
          <>
            <Section id="what" title="What changed">
              <Field label="Action"><Value mono copy label="action">{d.action}</Value></Field>
              <Field label="Target type">{target.type}</Field>
              <Field label="Target">{target.label}</Field>
              <Field label="Target id"><Value mono copy label="target id">{target.id}</Value></Field>
              <Field label="Setting">{target.key ? <Mono>{target.key}</Mono> : null}</Field>
              <Field label="Values" wide>{d.changes && d.changes.length ? <ChangesTable changes={d.changes} /> : null}</Field>
              <Field label="Other facts" wide>{facts ? <KeyValues data={facts} /> : null}</Field>
              <Field label="Changes">{d.changes && d.changes.length === 0 && !facts ? "This entry records that the action happened; it holds no before and after." : null}</Field>
            </Section>
            <Section id="who" title="Who did it">
              <PersonFields actor={d.actor} />
            </Section>
            <Section id="where" title="Where and how">
              <AddressFields ip={d.ip} country={d.country} ray={d.ray} />
              <Field label="Call">{d.method || d.route ? <Value mono copy label="call">{[d.method, d.route].filter(Boolean).join(" ")}</Value> : null}</Field>
              <DeviceFields ua={d.ua} />
            </Section>
            <Section id="when" title="When">
              <WhenFields at={d.at} />
            </Section>
            <Section id="request" title="The API request">
              <Field label="Request id"><Value mono copy label="request id">{d.rid}</Value></Field>
              <Field label="Request">{d.request ? <Mono>{d.request.method} {d.request.path || d.request.route} → {d.request.status}</Mono> : null}</Field>
              <Field label="In the request log">{d.rid ? <LogLink href={logHref("requests", d.rid)}>{d.request ? "Open the API request" : "Look for the API request"}</LogLink> : null}</Field>
            </Section>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
