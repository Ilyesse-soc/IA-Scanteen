import type { ApiErrorResponse, DashboardSummaryResponse } from "@/types";

export async function getDashboardSummaryApi(): Promise<DashboardSummaryResponse> {
  const res = await fetch("/api/dashboard/summary", {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
  });

  const data = (await res.json().catch(() => null)) as DashboardSummaryResponse | ApiErrorResponse | null;

  if (!res.ok) {
    const message =
      (data && "error" in data && typeof data.error?.message === "string" && data.error.message) ||
      "Impossible de charger la vue d'ensemble.";
    throw new Error(message);
  }

  if (!data || typeof data !== "object" || !("kpis" in data)) {
    throw new Error("Reponse invalide du dashboard.");
  }

  return data as DashboardSummaryResponse;
}
