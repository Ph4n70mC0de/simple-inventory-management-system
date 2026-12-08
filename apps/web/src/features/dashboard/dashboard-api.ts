import { apiFetch } from "../../lib/api-client";
import type { DashboardSummaryResponse } from "./types";

export function fetchDashboardSummary(): Promise<DashboardSummaryResponse> {
  return apiFetch<DashboardSummaryResponse>("/dashboard/summary", {
    method: "GET",
  });
}
