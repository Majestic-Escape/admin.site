"use client";
// Logs: what the platform did, in four views (API requests, incoming
// webhooks, emails, the admin audit trail). Route-based tabs, so each view is
// its own small bundle, its own URL and its own table state. The strip of
// counts is one cheap summary of the last 24 hours (server.me
// services/adminLogs.js summary); the badge on a tab is the number of
// problems there, shown only when there are some.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchLogsSummary } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";

const TABS = [
  { href: "/dashboard/logs/requests", label: "API requests", problems: (s) => s.requests.serverErrors, what: "server errors" },
  { href: "/dashboard/logs/webhooks", label: "Webhooks", problems: (s) => s.webhooks.errors + s.webhooks.rejected, what: "failed or rejected" },
  { href: "/dashboard/logs/emails", label: "Emails", problems: (s) => s.emails.failed, what: "failed" },
  { href: "/dashboard/logs/audit", label: "Audit", problems: () => 0, what: "" },
];

export default function LogsLayout({ children }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: summary } = useQuery({ queryKey: queryKeys.adminLogsSummary, queryFn: fetchLogsSummary, ...LOGS });
  const fetching = useIsFetching({ queryKey: queryKeys.adminLogsAll }) + useIsFetching({ queryKey: queryKeys.adminLogsSummary }) > 0;

  // The only way to see newer rows: nothing here polls.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.adminLogsAll });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminLogsSummary });
  };

  return (
    <div className="flex-1 space-y-4 bg-gray-200 px-4 pt-8 pb-24 sm:px-8 md:p-8 md:pt-6" data-testid="logs-root">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-3xl font-semibold tracking-tight font-bricolage">Logs</h2>
          <p className="mt-1 max-w-2xl text-sm text-gray-700">
            What the platform did: API calls, payment webhooks, emails and admin actions. Times are in IST. Nothing here refreshes by itself.
          </p>
        </div>
        {/* aria-disabled, not disabled: disabling the focused button would drop keyboard focus to the page */}
        <Button type="button" variant="outline" className="bg-white aria-disabled:cursor-wait aria-disabled:opacity-60" onClick={() => { if (!fetching) refresh(); }} aria-disabled={fetching || undefined} data-testid="logs-refresh">
          <RefreshCw className={`mr-2 h-4 w-4 ${fetching ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <nav aria-label="Log views">
        <ul className="grid grid-cols-2 gap-1 rounded-lg bg-white p-1 shadow-sm sm:inline-flex">
          {TABS.map((tab) => {
            const active = pathname.startsWith(tab.href);
            const n = summary ? tab.problems(summary) : 0;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primaryGreen sm:py-1.5 ${
                    active ? "bg-primaryGreen text-white" : "text-gray-600 hover:bg-gray-100"
                  }`}
                  data-testid={`logs-tab-${tab.href.split("/").pop()}`}
                >
                  {tab.label}
                  {n > 0 ? (
                    <span
                      className={`me-fade-in rounded-full px-1.5 text-[11px] font-semibold ${active ? "bg-white text-primaryGreen" : "bg-red-100 text-red-700"}`}
                      title={`${n} ${tab.what} in the last 24 hours`}
                    >
                      {n}
                      <span className="sr-only"> {tab.what} in the last 24 hours</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {children}
    </div>
  );
}
