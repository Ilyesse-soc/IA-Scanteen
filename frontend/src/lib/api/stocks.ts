import type { ApiErrorResponse, StocksSummaryResponse } from "@/types";

export async function getStocksSummaryApi(coverageDays = 5): Promise<StocksSummaryResponse> {
  const res = await fetch(`/api/stocks/summary?coverage_days=${encodeURIComponent(String(coverageDays))}`, {
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
  });

  const data = (await res.json().catch(() => null)) as StocksSummaryResponse | ApiErrorResponse | null;

  if (!res.ok) {
    const message =
      (data && "error" in data && typeof data.error?.message === "string" && data.error.message) ||
      "Impossible de charger les stocks.";
    throw new Error(message);
  }

  if (!data || typeof data !== "object" || !("items" in data)) {
    throw new Error("Reponse invalide des stocks.");
  }

  return data as StocksSummaryResponse;
}
