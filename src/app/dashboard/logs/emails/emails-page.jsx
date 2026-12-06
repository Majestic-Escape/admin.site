"use client";
// Emails: one row per mail the platform tried to send (server.me
// utils/sendEmail.js). "Sent" means the mail provider accepted it: that is what
// uses the provider's daily allowance. "Blocked" is mail the platform email
// switch (Settings) stopped; "Skipped" is a test address that is never mailed.
// Never holds the text, the details inside a mail, an attachment or a sign-in code.
import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MailX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { fetchEmailControl, fetchLogsSummary } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";
import { EMAIL_KIND_LABELS, EMAIL_REASON_LABELS, formatDuration, formatLogTime } from "@/lib/log-format";
import { DetailDialog, Field, FilterSelect, LogTableSkeleton, Mono, PeriodSelect, Pill, TimeCell, useDetail } from "../_components/log-ui";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", status: "all", kind: "all", period: "7d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.status !== "all") p.set("status", f.status);
  if (f.kind !== "all") p.set("kind", f.kind);
}
const HEADERS = ["Time", "To", "Type", "Status", "Detail"];
const COLUMNS = HEADERS.length;
const STATUS = { sent: ["ok", "Sent"], failed: ["bad", "Failed"], blocked: ["warn", "Blocked"], skipped: ["muted", "Skipped"] };
const StatusTag = ({ status }) => <Pill tone={(STATUS[status] || STATUS.skipped)[0]}>{(STATUS[status] || [null, status])[1]}</Pill>;
// the template number or the subject: what the mail was
const whatOf = (r) => r.subject || (r.templateId ? `Template #${r.templateId}` : "");
// why it was not sent, or what went wrong
const detailOf = (r) => (r.status === "failed" ? r.error : EMAIL_REASON_LABELS[r.reason] || r.reason || (r.provider === "test" ? "Test run, nothing left the server" : ""));

export default function EmailsPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("emails", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, status, kind, period } = list.filters;
  const { data: summary } = useQuery({ queryKey: queryKeys.adminLogsSummary, queryFn: fetchLogsSummary, ...LOGS });
  const { data: control } = useQuery({ queryKey: queryKeys.emailControl, queryFn: fetchEmailControl, ...LOGS });
  const detail = useDetail();
  const open = detail.shown;
  const off = control && !control.control.enabled;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Emails</CardTitle>
        <CardDescription>
          Every mail the platform tried to send, newest first. {summary ? `In the last 24 hours: ${summary.emails.sent} sent, ${summary.emails.failed} failed, ${summary.emails.blocked} blocked. Compare "sent" with your mail provider's daily limit. ` : ""}
          Rows are deleted after {summary ? summary.retentionDays.emails : 30} days.
        </CardDescription>
        {off ? (
          <div className="me-fade-in mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" data-testid="emails-off-banner">
            <MailX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <span className="font-medium">Platform emails are switched off.</span> New mail is blocked and shows here as &ldquo;Blocked&rdquo;.{" "}
              <Link href="/dashboard/settings" className="font-medium underline underline-offset-2">Change it in Settings</Link>
            </p>
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search address, subject or message id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
          <PeriodSelect value={period} onChange={(v) => list.setFilter("period", v)} />
          <FilterSelect value={status} onChange={(v) => list.setFilter("status", v)} label="Status" allLabel="All statuses" testId="filter-status" options={[{ value: "sent", label: "Sent" }, { value: "failed", label: "Failed" }, { value: "blocked", label: "Blocked by the switch" }, { value: "skipped", label: "Skipped (test address)" }]} />
          <FilterSelect value={kind} onChange={(v) => list.setFilter("kind", v)} label="Type" allLabel="All types" testId="filter-kind" options={Object.entries(EMAIL_KIND_LABELS).map(([value, label]) => ({ value, label }))} />
        </DataTableToolbar>
        {loading ? (
          <LogTableSkeleton headers={HEADERS} />
        ) : (
          <>
            <Table data-testid="emails-table">
              <TableHeader>
                <TableRow>
                  <TableHead><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="To" sortKey="to" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Type" sortKey="kind" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Status" sortKey="status" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Detail</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No emails match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <TableRow key={r._id} data-testid="email-row">
                      <TimeCell value={r.at} label={`email to ${r.to}`} onOpen={detail.show(r)} />
                      <TableCell className="max-w-[14rem] break-all">{r.to || "—"}</TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="block text-sm">{EMAIL_KIND_LABELS[r.kind] || r.kind}</span>
                        <span className="block text-xs text-muted-foreground">{whatOf(r)}</span>
                      </TableCell>
                      <TableCell><StatusTag status={r.status} /></TableCell>
                      <TableCell className="hidden max-w-[22rem] text-sm text-muted-foreground md:table-cell">{detailOf(r) || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="emails" />
          </>
        )}
      </CardContent>
      <DetailDialog open={!!detail.item} onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo} title={open ? `Email to ${open.to}` : ""} description={open ? formatLogTime(open.at).title : ""} note="The text of the mail, the details inside it and any sign-in code are never stored.">
        {open ? (
          <>
            <Field label="Status"><StatusTag status={open.status} /></Field>
            <Field label="Type">{EMAIL_KIND_LABELS[open.kind] || open.kind}</Field>
            <Field label="What">{whatOf(open)}</Field>
            <Field label="Why not sent">{open.status === "blocked" || open.status === "skipped" ? EMAIL_REASON_LABELS[open.reason] || open.reason : null}</Field>
            <Field label="Error">{open.error}</Field>
            <Field label="Provider answer">{open.httpStatus ? `HTTP ${open.httpStatus}` : null}</Field>
            <Field label="Message id"><Mono className="break-all">{open.messageId}</Mono></Field>
            <Field label="Attachments">{open.attachments ? `${open.attachments}` : null}</Field>
            <Field label="Took">{formatDuration(open.ms)}</Field>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
