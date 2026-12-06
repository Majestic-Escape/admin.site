"use client";
// Audit: the trail of what admins (and scheduled maintenance) changed (server.me
// models/AdminAuditLog.js). Rows are written in the same transaction as the
// change itself and are never deleted. By design they hold ids and the
// before/after of the change, never emails, document contents or full URLs.
import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { ACTION_LABELS, actionLabel, formatLogTime } from "@/lib/log-format";
import { DetailDialog, Field, FilterSelect, LogTableSkeleton, Mono, PeriodSelect, Pill, TimeCell, useDetail } from "../_components/log-ui";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", action: "all", actorKind: "all", period: "30d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.action !== "all") p.set("action", f.action);
  if (f.actorKind !== "all") p.set("actorKind", f.actorKind);
}
const HEADERS = ["Time", "Action", "By", "Target"];
const COLUMNS = HEADERS.length;

function Who({ actor }) {
  if (actor.kind === "system") return <Pill>Scheduled task</Pill>;
  return (
    <span className="block min-w-0">
      <span className="block break-words text-sm font-medium text-gray-900">{actor.name || "Unknown admin"}</span>
      <span className="block break-all text-xs text-muted-foreground">{actor.email || actor.id || ""}</span>
    </span>
  );
}
const targetText = (t) => [t.type, t.key || t.id].filter(Boolean).join(" · ");

export default function AuditPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("audit", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, action, actorKind, period } = list.filters;
  const detail = useDetail();
  const open = detail.shown;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Audit</CardTitle>
        <CardDescription>
          Who changed what, newest first. Each row is written in the same step as the change itself and is kept for good. Only some admin actions are recorded (renames, listing deletes, KYC document access, the homepage banner, website sections, the email switch and refunds).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search by id (person or target) or setting name" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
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
                  <TableHead><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Action" sortKey="action" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead>By</TableHead>
                  <TableHead className="hidden md:table-cell">Target</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No audit entries match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <TableRow key={r._id} data-testid="audit-row">
                      <TimeCell value={r.at} label={actionLabel(r.action)} onOpen={detail.show(r)} />
                      <TableCell>
                        <span className="block text-sm font-medium text-gray-900">{actionLabel(r.action)}</span>
                        <Mono className="text-muted-foreground">{r.action}</Mono>
                      </TableCell>
                      <TableCell className="max-w-[14rem]"><Who actor={r.actor} /></TableCell>
                      <TableCell className="hidden max-w-[18rem] break-all text-sm text-muted-foreground md:table-cell">{targetText(r.target) || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="entries" />
          </>
        )}
      </CardContent>
      <DetailDialog open={!!detail.item} onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo} title={open ? actionLabel(open.action) : ""} description={open ? formatLogTime(open.at).title : ""} json={open ? open.details : undefined} note={open && open.details ? "What changed:" : null}>
        {open ? (
          <>
            <Field label="Action"><Mono>{open.action}</Mono></Field>
            <Field label="By">{open.actor.kind === "system" ? "A scheduled task" : open.actor.name || "Unknown admin"}</Field>
            <Field label="Email">{open.actor.email}</Field>
            <Field label="Admin id"><Mono className="break-all">{open.actor.id}</Mono></Field>
            <Field label="Target type">{open.target.type}</Field>
            <Field label="Target id"><Mono className="break-all">{open.target.id}</Mono></Field>
            <Field label="Setting">{open.target.key ? <Mono>{open.target.key}</Mono> : null}</Field>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
