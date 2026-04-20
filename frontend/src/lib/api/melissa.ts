/**
 * API client pour Melissa - Assistant IA SmartCanteen
 */

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface MelissaChatRequest {
  question: string;
  conversation_history?: ChatMessage[];
}

export interface MelissaChatResponse {
  response: string;
  urgency?: "low" | "medium" | "high" | "critical";
  next_actions?: string[];
  context_summary?: Record<string, unknown>;
}

/**
 * Envoie une question à Melissa et reçoit une réponse intelligente.
 */
export async function askMelissaApi(
  request: MelissaChatRequest
): Promise<MelissaChatResponse> {
  const res = await fetch("/api/v1/melissa/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  const data = (await res.json().catch(() => null)) as MelissaChatResponse | null;

  if (!res.ok) {
    const message =
      (data && "detail" in data && typeof data.detail === "string" && data.detail) ||
      "Erreur lors de la communication avec Melissa.";
    throw new Error(message);
  }

  if (!data || typeof data !== "object" || !("response" in data)) {
    throw new Error("Réponse invalide de Melissa.");
  }

  return data;
}

/**
 * Vérifie que Melissa est en ligne et opérationnel.
 */
export async function checkMelissaHealthApi(): Promise<{ status: string; melissa?: string }> {
  try {
    const res = await fetch("/api/v1/melissa/health");
    return (await res.json()) as { status: string; melissa?: string };
  } catch {
    return { status: "error" };
  }
}
