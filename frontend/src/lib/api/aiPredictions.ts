/**
 * lib/api/aiPredictions.ts — Appels API IA via le proxy Next (/api/ai/*)
 */

import type { AiPredictionRequest, AiPredictionResponse, ApiErrorResponse } from "@/types";

export async function createAiPredictionApi(
  body: AiPredictionRequest
): Promise<AiPredictionResponse> {
  const res = await fetch("/api/ai/predictions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => null)) as AiPredictionResponse | ApiErrorResponse | null;

  if (!res.ok) {
    const message =
      (data && "error" in data && typeof data.error?.message === "string" && data.error.message) ||
      "Erreur lors de l'appel au backend IA.";
    throw new Error(message);
  }

  if (!data || typeof data !== "object" || !("taux_participation_predit" in data)) {
    throw new Error("Réponse invalide du backend IA.");
  }

  return data as AiPredictionResponse;
}
