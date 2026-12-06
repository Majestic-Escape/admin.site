import { redirect } from "next/navigation";

// /dashboard/logs has no content of its own: the API requests view is the first tab.
export default function LogsIndex() {
  redirect("/dashboard/logs/requests");
}
