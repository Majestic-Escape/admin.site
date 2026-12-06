"use client";
// Incoming webhooks: every delivery from Razorpay (payments and payouts) to
// POST /paymentforpayout/payout/update, with the signature result and what the
// platform did with it. Only an allow-listed summary of each event is stored:
// never a customer's email, phone, UPI id or card, nor a host's bank details.
// A delivery whose signature did not verify is logged without its body.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { fetchWebhookLog } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";
import { OUTCOME_LABELS, OUTCOME_TONE, WEBHOOK_EVENTS, formatDuration, formatLogTime, formatPaise } from "@/lib/log-format";
import { DetailDialog, Field, FilterSelect, LogTableSkeleton, Mono, PeriodSelect, Pill, StatusPill, TimeCell, useDetail } from "../_components/log-ui";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", outcome: "all", event: "all", signature: "all", period: "30d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.outcome !== "all") p.set("outcome", f.outcome);
  if (f.event !== "all") p.set("event", f.event);
  if (f.signature !== "all") p.set("signature", f.signature);
}
const HEADERS = ["Time", "Event", "Outcome", "Amount", "Reference", "Answer", "Signature"];
const COLUMNS = HEADERS.length;

const OutcomePill = ({ outcome }) => <Pill tone={OUTCOME_TONE[outcome] || "muted"}>{OUTCOME_LABELS[outcome] || outcome}</Pill>;
const SignaturePill = ({ signature }) => <Pill tone={signature === "valid" ? "ok" : "bad"}>{signature === "valid" ? "Verified" : signature === "invalid" ? "Wrong" : "Missing"}</Pill>;
const referenceOf = (r) => r.paymentId || r.payoutId || r.orderId || "";

export default function WebhooksPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("webhooks", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, outcome, event, signature, period } = list.filters;
  const detail = useDetail();
  const open = detail.shown;
  // the allow-listed summary is only fetched for the row being looked at
  const eventQuery = useQuery({ queryKey: queryKeys.webhookLog(open && open._id), queryFn: () => fetchWebhookLog(open._id), enabled: !!open, ...LOGS });
  const full = eventQuery.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Incoming webhooks</CardTitle>
        <CardDescription>
          Razorpay payment and payout events, newest first. Personal and bank details are never stored, and a delivery with a wrong signature is recorded without its content.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search payment, order, payout or event id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
          <PeriodSelect value={period} onChange={(v) => list.setFilter("period", v)} />
          <FilterSelect value={outcome} onChange={(v) => list.setFilter("outcome", v)} label="Outcome" allLabel="All outcomes" testId="filter-outcome" className="md:w-[max(190px,11.875rem)]" options={Object.entries(OUTCOME_LABELS).map(([value, label]) => ({ value, label }))} />
          <FilterSelect value={event} onChange={(v) => list.setFilter("event", v)} label="Event" allLabel="All events" testId="filter-event" className="md:w-[max(190px,11.875rem)]" options={WEBHOOK_EVENTS.map((e) => ({ value: e, label: e }))} />
          <FilterSelect value={signature} onChange={(v) => list.setFilter("signature", v)} label="Signature" allLabel="Any signature" testId="filter-signature" options={[{ value: "valid", label: "Verified" }, { value: "invalid", label: "Wrong" }, { value: "missing", label: "Missing" }]} />
        </DataTableToolbar>
        {loading ? (
          <LogTableSkeleton headers={HEADERS} />
        ) : (
          <>
            <Table data-testid="webhooks-table">
              <TableHeader>
                <TableRow>
                  <TableHead><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Event" sortKey="event" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead><SortableHeader label="Outcome" sortKey="outcome" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Amount" sortKey="amount" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Reference</TableHead>
                  <TableHead className="hidden sm:table-cell">Answer</TableHead>
                  <TableHead className="hidden lg:table-cell">Signature</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No webhook deliveries match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <TableRow key={r._id} data-testid="webhook-row">
                      <TimeCell value={r.at} label={`${r.event || "webhook"} ${OUTCOME_LABELS[r.outcome] || r.outcome}`} onOpen={detail.show(r)} />
                      <TableCell>{r.event ? <Mono>{r.event}</Mono> : <span className="text-muted-foreground">not read</span>}</TableCell>
                      <TableCell><OutcomePill outcome={r.outcome} /></TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatPaise(r.amount, r.currency || "INR")}</TableCell>
                      <TableCell className="hidden md:table-cell">{referenceOf(r) ? <Mono className="break-all">{referenceOf(r)}</Mono> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="hidden sm:table-cell"><StatusPill status={r.httpStatus} /></TableCell>
                      <TableCell className="hidden lg:table-cell"><SignaturePill signature={r.signature} /></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataTablePagination page={list.page} pageSize={list.pageSize} total={total} onPageChange={list.setPage} onPageSizeChange={list.setPageSize} isLoading={isFetching} itemLabel="deliveries" />
          </>
        )}
      </CardContent>
      <DetailDialog
        open={!!detail.item}
        onOpenChange={(o) => { if (!o) detail.hide(); }}
        returnFocusTo={detail.returnFocusTo}
        title={open ? open.event || "Delivery not read" : ""}
        description={open ? formatLogTime(open.at).title : ""}
        json={full && full.summary ? full.summary : undefined}
        note={open ? (open.signature !== 'valid' ? 'This delivery did not verify, so its content was not read or stored.' : eventQuery.isPending ? 'Loading the event summary…' : eventQuery.isError ? "Couldn't load the event summary." : null) : null}
      >
        {open ? (
          <>
            <Field label="Outcome"><OutcomePill outcome={open.outcome} /></Field>
            <Field label="Answer sent"><StatusPill status={open.httpStatus} /></Field>
            <Field label="Signature"><SignaturePill signature={open.signature} /></Field>
            <Field label="Amount">{open.amount !== undefined ? formatPaise(open.amount, open.currency || "INR") : null}</Field>
            <Field label="Payment"><Mono className="break-all">{open.paymentId}</Mono></Field>
            <Field label="Order"><Mono className="break-all">{open.orderId}</Mono></Field>
            <Field label="Payout"><Mono className="break-all">{open.payoutId}</Mono></Field>
            <Field label="Event id"><Mono className="break-all">{open.eventId}</Mono></Field>
            <Field label="Took">{formatDuration(open.ms)}</Field>
            <Field label="Size">{open.bodyBytes !== undefined ? `${open.bodyBytes} bytes` : null}</Field>
            <Field label="Error">{open.error}</Field>
            <Field label="From"><Mono>{open.ip}</Mono></Field>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
