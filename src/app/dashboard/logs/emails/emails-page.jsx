"use client";
// Emails: one row per mail the platform tried to send (server.me
// utils/sendEmail.js). "Sent" means the mail provider accepted it: that is what
// uses the provider's daily allowance. "Blocked" is mail the platform email
// switch (Settings) stopped; "Skipped" is a test address that is never mailed.
// A row says who it went to and from whom, what it was (a template's values, or
// the text of a notification the server built), what the provider answered and
// which call caused it. A sign-in code mail keeps no content at all, and no
// token or attachment is ever stored.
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
import { EMAIL_KIND_LABELS, EMAIL_REASON_LABELS, formatDuration, formatExactTime } from "@/lib/log-format";
import { Block, DetailDialog, DetailsCell, DetailsHead, Field, FilterSelect, KeyValues, LogRow, LogTableSkeleton, Mono, PeriodSelect, Pill, Section, TimeCell, Value, useDetail } from "../_components/log-ui";
import { LogLink, WhenFields, logHref } from "../_components/log-parts";
import { useLogDetail } from "../_components/use-log-detail";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", status: "all", kind: "all", period: "7d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.status !== "all") p.set("status", f.status);
  if (f.kind !== "all") p.set("kind", f.kind);
}
const HEADERS = ["Time", "To", "What", "Status", "Detail", "Caused by", "Details"];
const COLUMNS = HEADERS.length;
const STATUS = { sent: ["ok", "Sent"], failed: ["bad", "Failed"], blocked: ["warn", "Blocked"], skipped: ["muted", "Skipped"] };
const StatusTag = ({ status }) => <Pill tone={(STATUS[status] || STATUS.skipped)[0]}>{(STATUS[status] || [null, status])[1]}</Pill>;
// the template number or the subject: what the mail was
const whatOf = (r) => r.subject || (r.templateId ? `Template #${r.templateId}` : "");
// why it was not sent, or what went wrong
const detailOf = (r) => (r.status === "failed" ? r.error : EMAIL_REASON_LABELS[r.reason] || r.reason || (r.provider === "test" ? "Test run, nothing left the server" : ""));
const triggerOf = (r) => (r.trigger && r.trigger.route ? `${r.trigger.method || ""} ${r.trigger.route}`.trim() : "");
const NO_CONTENT_KINDS = new Set(["code", "admin_code"]);

export default function EmailsPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("emails", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, status, kind, period } = list.filters;
  const { data: summary } = useQuery({ queryKey: queryKeys.adminLogsSummary, queryFn: fetchLogsSummary, ...LOGS });
  const { data: control } = useQuery({ queryKey: queryKeys.emailControl, queryFn: fetchEmailControl, ...LOGS });
  const detail = useDetail(rows);
  const open = detail.shown;
  // what the mail contained (its values or its text) is fetched for the open row only
  const full = useLogDetail("emails", detail.shown && detail.shown._id);
  const d = open ? (full.data && full.data._id === open._id ? { ...open, ...full.data } : open) : null;
  const off = control && !control.control.enabled;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Emails</CardTitle>
        <CardDescription>
          Every mail the platform tried to send, newest first. {summary ? `In the last 24 hours: ${summary.emails.sent} sent, ${summary.emails.failed} failed, ${summary.emails.blocked} blocked. Compare "sent" with your mail provider's daily limit. ` : ""}
          Open a row for the whole mail: who it went to, what it was, what the provider answered and which call caused it. Sign-in code mails keep no content. Rows are deleted after {summary ? summary.retentionDays.emails : 30} days.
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
      <CardContent className="px-3 sm:px-6">
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search address, subject, message id or request id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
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
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="To" sortKey="to" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="What" sortKey="kind" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Status" sortKey="status" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Detail</TableHead>
                  <TableHead className="hidden lg:table-cell">Caused by</TableHead>
                  <DetailsHead />
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No emails match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <LogRow key={r._id} row={r} detail={detail} testId="email-row">
                      <TimeCell value={r.at} />
                      <TableCell className="max-w-[9rem] px-2 sm:max-w-[14rem] sm:px-4">
                        <span className="block break-all">{r.to || "—"}</span>
                        <span className="mt-1 block sm:hidden"><StatusTag status={r.status} /></span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="block text-sm">{EMAIL_KIND_LABELS[r.kind] || r.kind}</span>
                        <span className="block text-xs text-muted-foreground">{whatOf(r)}</span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell"><StatusTag status={r.status} /></TableCell>
                      <TableCell className="hidden max-w-[20rem] text-sm text-muted-foreground md:table-cell">{detailOf(r) || "—"}</TableCell>
                      <TableCell className="hidden max-w-[16rem] lg:table-cell">{triggerOf(r) ? <Mono className="break-all text-gray-700">{triggerOf(r)}</Mono> : <span className="text-xs text-muted-foreground">Background job or script</span>}</TableCell>
                      <DetailsCell detail={detail} row={r} label={`email to ${r.to || "(no address)"}`} />
                    </LogRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="emails" />
          </>
        )}
      </CardContent>
      <DetailDialog
        open={!!detail.item}
        onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo}
        nav={detail}
        title={d ? `Email to ${d.to || "(no address)"}` : ""}
        subtitle={d ? formatExactTime(d.at) : ""}
        badges={d ? (<><StatusTag status={d.status} /><span className="text-sm text-gray-700">{EMAIL_KIND_LABELS[d.kind] || d.kind}</span></>) : null}
        state={{ loading: !!detail.item && full.isPending, error: !!detail.item && full.isError, onRetry: full.refetch }}
        raw={d || undefined}
        note="Sign-in codes, tokens in links and attachments are never stored. A code or a token passed as a value is replaced by [hidden]."
      >
        {d ? (
          <>
            <Section id="what" title="What was sent">
              <Field label="To"><Value copy label="address">{d.to}</Value></Field>
              <Field label="From">{d.from}</Field>
              <Field label="Type">{EMAIL_KIND_LABELS[d.kind] || d.kind}</Field>
              <Field label="Subject">{d.subject}</Field>
              <Field label="Template">{d.templateId ? `#${d.templateId}` : null}</Field>
              <Field label="Why it was not sent">{d.status === "blocked" || d.status === "skipped" ? EMAIL_REASON_LABELS[d.reason] || d.reason : null}</Field>
              <Field label="Attachments">{d.attachments ? `${d.attachments} (the files themselves are not stored)` : null}</Field>
            </Section>
            <Section id="content" title="What it said">
              <Field label="Values filled in" wide>{d.params ? <KeyValues data={d.params} /> : null}</Field>
              <Field label="Text" wide>{d.text ? <Block value={d.text} label="Text of the mail" pre /> : null}</Field>
              <Field label="Content">
                {NO_CONTENT_KINDS.has(d.kind)
                  ? "A sign-in code mail keeps no content, so the code can never be read from here."
                  : full.data && !d.params && !d.text
                    ? "Not recorded for this mail (it was sent before mail contents were kept)."
                    : null}
              </Field>
            </Section>
            <Section id="result" title="What the provider said">
              <Field label="Provider answer">{d.httpStatus ? `HTTP ${d.httpStatus}` : null}</Field>
              <Field label="Provider code">{d.errorCode ? <Mono>{d.errorCode}</Mono> : null}</Field>
              <Field label="Error">{d.error}</Field>
              <Field label="Message id"><Value mono copy label="message id">{d.messageId}</Value></Field>
              <Field label="Sent by">{d.provider === "test" ? "The test seam (nothing left the server)" : null}</Field>
              <Field label="Took">{formatDuration(d.ms)}</Field>
            </Section>
            <Section id="caused" title="Which call caused it">
              <Field label="Call">{triggerOf(d) ? <Value mono copy label="call">{triggerOf(d)}</Value> : <span className="text-muted-foreground">Not a request: a background job or a script sent it.</span>}</Field>
              <Field label="Made by">{d.trigger ? (d.trigger.actorKind === "anonymous" ? "Not signed in" : [d.trigger.actorKind, d.trigger.actorId].filter(Boolean).join(" · ")) : null}</Field>
              <Field label="Request id"><Value mono copy label="request id">{d.rid}</Value></Field>
              <Field label="Request">{d.request ? <Mono>{d.request.method} {d.request.path || d.request.route} → {d.request.status}</Mono> : null}</Field>
              <Field label="In the request log">{d.rid ? <LogLink href={logHref("requests", d.rid)}>{d.request ? "Open the API request" : "Look for the API request"}</LogLink> : null}</Field>
            </Section>
            <Section id="when" title="When">
              <WhenFields at={d.at} />
            </Section>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
