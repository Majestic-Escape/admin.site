"use client";
// Incoming webhooks: every delivery from Razorpay (payments and payouts) to
// POST /paymentforpayout/payout/update, with the signature result, what the
// platform did with it, how it arrived and what it carried. The payload is kept
// as Razorpay sent it with the payer's and the host's contact details masked and
// never a card number, CVV or full bank account number. A delivery whose
// signature did not verify is never read as an event, but what it sent is kept
// for you to look at.
import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DataTableEmpty, DataTableError, DataTablePagination, DataTableToolbar, SortableHeader } from "@/components/data-table";
import { OUTCOME_HELP, OUTCOME_LABELS, OUTCOME_TONE, WEBHOOK_EVENTS, formatBytes, formatDuration, formatExactTime, formatPaise, statusText } from "@/lib/log-format";
import { Block, DetailDialog, DetailsCell, DetailsHead, Field, FilterSelect, KeyValues, LogRow, LogTableSkeleton, Mono, PeriodSelect, Pill, Section, StatusPill, TimeCell, Value, useDetail } from "../_components/log-ui";
import { AddressFields, DeviceFields, LogLink, WhenFields, WhereCell, logHref } from "../_components/log-parts";
import { useLogDetail } from "../_components/use-log-detail";
import { useLogList } from "../_components/use-log-list";

const FILTERS = { q: "", outcome: "all", event: "all", signature: "all", period: "30d" };
function toParams(f, p) {
  if (f.q) p.set("q", f.q);
  if (f.outcome !== "all") p.set("outcome", f.outcome);
  if (f.event !== "all") p.set("event", f.event);
  if (f.signature !== "all") p.set("signature", f.signature);
}
const HEADERS = ["Time", "Event", "Outcome", "Amount", "Reference", "Answer", "Signature", "From", "Details"];
const COLUMNS = HEADERS.length;

const OutcomePill = ({ outcome }) => <Pill tone={OUTCOME_TONE[outcome] || "muted"}>{OUTCOME_LABELS[outcome] || outcome}</Pill>;
const SignaturePill = ({ signature }) => <Pill tone={signature === "valid" ? "ok" : "bad"}>{signature === "valid" ? "Verified" : signature === "invalid" ? "Wrong" : "Missing"}</Pill>;
const SIGNATURE_HELP = {
  valid: "The signature matches the shared secret, so the content can be trusted.",
  invalid: "The signature does not match the shared secret: the content was not trusted and nothing was applied.",
  missing: "The delivery carried no signature, so it was refused and its content was not trusted.",
};
const referenceOf = (r) => r.paymentId || r.payoutId || r.orderId || "";

export default function WebhooksPage() {
  const { list, rows, total, isPending: loading, isPlaceholderData, isFetching, error, refetch } = useLogList("webhooks", { defaultSort: "at:desc", filters: FILTERS, toParams });
  const { q, outcome, event, signature, period } = list.filters;
  const detail = useDetail(rows);
  const open = detail.shown;
  // the payload, the headers and the payment it is about are fetched for the open row only
  const full = useLogDetail("webhooks", detail.shown && detail.shown._id);
  const d = open ? (full.data && full.data._id === open._id ? { ...open, ...full.data } : open) : null;
  const payment = d && d.links && d.links.payment;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-absoluteDark font-bricolage font-medium text-xl">Incoming webhooks</CardTitle>
        <CardDescription>
          Razorpay payment and payout events, newest first. Open a row for the whole delivery: what it was about, how it arrived, what it carried and what the platform did. Contact details of the payer and the host are masked, and card numbers and full bank account numbers are never stored.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        <DataTableToolbar search={q} onSearchChange={(v) => list.setFilter("q", v)} searchPlaceholder="Search payment, order, payout, event or request id" onReset={list.reset} isDirty={list.isDirty} resultCount={loading ? undefined : total}>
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
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Time" sortKey="at" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="px-2 sm:px-4"><SortableHeader label="Event" sortKey="event" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Outcome" sortKey="outcome" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden sm:table-cell"><SortableHeader label="Amount" sortKey="amount" sort={list} onSort={list.toggleSort} /></TableHead>
                  <TableHead className="hidden md:table-cell">Reference</TableHead>
                  <TableHead className="hidden sm:table-cell">Answer</TableHead>
                  <TableHead className="hidden lg:table-cell">Signature</TableHead>
                  <TableHead className="hidden xl:table-cell">From</TableHead>
                  <DetailsHead />
                </TableRow>
              </TableHeader>
              <TableBody className={isPlaceholderData || isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
                {error ? (
                  <DataTableError colSpan={COLUMNS} error={error} onRetry={refetch} />
                ) : rows.length === 0 ? (
                  <DataTableEmpty colSpan={COLUMNS} message="No webhook deliveries match these filters." onReset={list.isDirty ? list.reset : undefined} />
                ) : (
                  rows.map((r) => (
                    <LogRow key={r._id} row={r} detail={detail} testId="webhook-row">
                      <TimeCell value={r.at} />
                      <TableCell className="px-2 sm:px-4">
                        {r.event ? <Mono>{r.event}</Mono> : <span className="text-muted-foreground">not read</span>}
                        <span className="mt-1 block sm:hidden [&>span]:whitespace-normal"><OutcomePill outcome={r.outcome} /></span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell"><OutcomePill outcome={r.outcome} /></TableCell>
                      <TableCell className="hidden whitespace-nowrap sm:table-cell">{formatPaise(r.amount, r.currency || "INR")}</TableCell>
                      <TableCell className="hidden md:table-cell">{referenceOf(r) ? <Mono className="break-all">{referenceOf(r)}</Mono> : <span className="text-muted-foreground">—</span>}</TableCell>
                      <TableCell className="hidden sm:table-cell"><StatusPill status={r.httpStatus} /></TableCell>
                      <TableCell className="hidden lg:table-cell"><SignaturePill signature={r.signature} /></TableCell>
                      <TableCell className="hidden xl:table-cell"><WhereCell ip={r.ip} country={r.country} /></TableCell>
                      <DetailsCell detail={detail} row={r} label={`${r.event || "webhook"} ${OUTCOME_LABELS[r.outcome] || r.outcome}`} />
                    </LogRow>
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
        nav={detail}
        title={d ? d.event || "Delivery that was not read" : ""}
        subtitle={d ? formatExactTime(d.at) : ""}
        badges={d ? (<><OutcomePill outcome={d.outcome} /><SignaturePill signature={d.signature} /><StatusPill status={d.httpStatus} /></>) : null}
        state={{ loading: !!detail.item && full.isPending, error: !!detail.item && full.isError, onRetry: full.refetch }}
        raw={d || undefined}
        note="The payload is shown as Razorpay sent it. Email addresses, phone numbers and UPI ids are masked, and card numbers, CVV and full bank account numbers are never stored."
      >
        {d ? (
          <>
            <Section id="what" title="What it was about">
              <Field label="Event">{d.event ? <Mono>{d.event}</Mono> : d.signature !== "valid" ? "Not read: the signature did not verify, so the event was never trusted." : "The delivery carried no event name, or its body could not be read."}</Field>
              <Field label="Amount">{d.amount !== undefined ? formatPaise(d.amount, d.currency || "INR") : null}</Field>
              <Field label="Payment"><Value mono copy label="payment id">{d.paymentId}</Value></Field>
              <Field label="Order"><Value mono copy label="order id">{d.orderId}</Value></Field>
              <Field label="Payout"><Value mono copy label="payout id">{d.payoutId}</Value></Field>
              <Field label="Razorpay event id"><Value mono copy label="event id">{d.eventId}</Value></Field>
              <Field label="Booking">{payment && payment.bookingId ? <LogLink href={`/dashboard/booking-details?booking=${encodeURIComponent(payment.bookingId)}`}>Open the booking</LogLink> : null}</Field>
              <Field label="Listing">{payment && payment.propertyId ? <LogLink href={`/dashboard/view-property?property=${encodeURIComponent(payment.propertyId)}`}>Open the listing</LogLink> : null}</Field>
              <Field label="Payment in our records">{payment ? `${payment.status || "—"}${payment.paymentType ? ` (${payment.paymentType})` : ""}${payment.amount !== undefined ? `, ${formatPaise(payment.amount, payment.currency || "INR")}` : ""}` : null}</Field>
            </Section>
            <Section id="result" title="What the platform did">
              <Field label="Outcome"><span className="inline-flex flex-wrap items-center gap-2"><OutcomePill outcome={d.outcome} /><span className="text-sm text-gray-700">{OUTCOME_HELP[d.outcome] || ""}</span></span></Field>
              <Field label="Answer sent"><span className="inline-flex items-center gap-2"><StatusPill status={d.httpStatus} />{statusText(d.httpStatus)}</span></Field>
              <Field label="Signature"><span className="inline-flex flex-wrap items-center gap-2"><SignaturePill signature={d.signature} /><span className="text-sm text-gray-700">{SIGNATURE_HELP[d.signature] || ""}</span></span></Field>
              <Field label="Error">{d.error}</Field>
              <Field label="Took">{formatDuration(d.ms)}</Field>
            </Section>
            <Section id="payload" title="What it carried">
              <Field label="Size">{d.bodyBytes !== undefined ? formatBytes(d.bodyBytes) : null}</Field>
              <Field label="Payload" wide>
                {d.payload ? (
                  <>
                    {d.signature !== "valid" ? <p className="mb-1 text-xs text-amber-800">This is what the sender claimed. It did not verify, so the platform ignored it.</p> : null}
                    <Block value={d.payload} label="Payload" />
                  </>
                ) : null}
              </Field>
              <Field label="Body (not JSON)" wide>{d.bodyPreview ? <Block value={d.bodyPreview} label="Body preview" pre /> : null}</Field>
              <Field label="Summary (older rows)" wide>{!d.payload && d.summary ? <Block value={d.summary} label="Summary" /> : null}</Field>
            </Section>
            <Section id="where" title="Where it came from">
              <AddressFields ip={d.ip} country={d.country} ray={d.ray} />
              <Field label="Address called"><Mono className="break-all">{d.host}</Mono></Field>
            </Section>
            <Section id="how" title="How it arrived">
              <DeviceFields ua={d.ua} />
              <Field label="Headers" wide>{d.headers ? <KeyValues data={d.headers} /> : null}</Field>
            </Section>
            <Section id="when" title="When">
              <WhenFields at={d.at} />
            </Section>
            <Section id="request" title="The API request">
              <Field label="Request id"><Value mono copy label="request id">{d.rid}</Value></Field>
              <Field label="Request">{d.request ? <span><Mono>{d.request.method} {d.request.path || d.request.route}</Mono> <StatusPill status={d.request.status} /> </span> : null}</Field>
              <Field label="In the request log">{d.rid ? <LogLink href={logHref("requests", d.rid)}>{d.request ? "Open the API request" : "Look for the API request"}</LogLink> : null}</Field>
            </Section>
          </>
        ) : null}
      </DetailDialog>
    </Card>
  );
}
