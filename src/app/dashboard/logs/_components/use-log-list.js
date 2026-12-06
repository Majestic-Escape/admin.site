"use client";
// One log table: its state (page, size, sort, filters) lives in the URL like
// every dashboard table, and each distinct state is one cached query. The
// time window ("last 24 hours") is turned into a date when the request is
// made, so a Refresh really looks at "now" and the cache key stays the same.
// No polling and no refetch on tab focus (lib/query-presets.ts LOGS): the
// admin reads, and presses Refresh for newer rows.
import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useListParams } from "@/components/data-table";
import { fetchLogs } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";
import { periodStart } from "@/lib/log-format";

/**
 * @param {"requests"|"webhooks"|"emails"|"audit"} kind
 * @param {{ defaultSort: string, filters: Record<string,string>, toParams: (filters: Record<string,string>, params: URLSearchParams) => void }} options
 *   filters / toParams must be module-level constants (they are hook dependencies).
 */
export function useLogList(kind, { defaultSort, filters, toParams }) {
  const list = useListParams({ defaultSort, filters });
  const period = list.filters.period;
  const base = useMemo(() => {
    const p = new URLSearchParams(list.apiParams);
    toParams(list.filters, p);
    return p.toString();
  }, [list.apiParams, list.filters, toParams]);

  const query = useQuery({
    queryKey: queryKeys.adminLogs(kind, `${base}|${period}`),
    queryFn: ({ signal }) => {
      const p = new URLSearchParams(base);
      const from = periodStart(period);
      if (from) p.set("from", from);
      return fetchLogs(kind, p.toString(), signal);
    },
    ...LOGS,
    placeholderData: keepPreviousData,
  });
  const rows = query.data?.data ?? [];
  const total = query.data?.total ?? 0;
  return { list, rows, total, ...query };
}
