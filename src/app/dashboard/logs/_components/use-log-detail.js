"use client";
// The whole record of the row that is open. A list only carries what a table row
// needs (no bodies, answers, payloads or mail contents); the rest is fetched when a
// row is opened, once per row (cached for a short while, so stepping back and
// forth does not ask again).
import { useQuery } from "@tanstack/react-query";
import { fetchLogDetail } from "@/lib/admin-api";
import { queryKeys } from "@/lib/query-keys";
import { LOGS } from "@/lib/query-presets";

/** @param {"requests"|"webhooks"|"emails"|"audit"} kind  @param {string|null|undefined} id  the open row, or nothing while closed */
export function useLogDetail(kind, id) {
  return useQuery({
    queryKey: queryKeys.logDetail(kind, id || ""),
    queryFn: () => fetchLogDetail(kind, id),
    enabled: !!id,
    ...LOGS,
  });
}
