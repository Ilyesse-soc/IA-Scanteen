/**
 * app/api/ai/predictions/route.ts — Proxy vers le backend IA (smartcanteen-ai-backend)
 *
 * Côté navigateur on appelle /api/ai/predictions (same-origin),
 * et ce route handler relaie vers l'API IA via AI_API_URL.
 */

import { NextResponse } from "next/server";

const AI_API_URL = process.env.AI_API_URL || "http://localhost:8001/api/v1";

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function extractMessageFromBackend(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const anyPayload = payload as { detail?: unknown; error?: { message?: unknown } };
  if (anyPayload.error && typeof anyPayload.error.message === "string") return anyPayload.error.message;
  if (typeof anyPayload.detail === "string") return anyPayload.detail;
  if (Array.isArray(anyPayload.detail)) return "Requête invalide.";
  return null;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Corps JSON invalide." } },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${AI_API_URL}/predictions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });

    const raw = await res.text();
    const data = raw ? safeJsonParse(raw) : null;

    if (!res.ok) {
      const backendMsg = extractMessageFromBackend(data);
      return NextResponse.json(
        {
          error: {
            code: "AI_API_ERROR",
            message: backendMsg || "Erreur lors de l'appel au backend IA.",
          },
        },
        { status: res.status }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err: unknown) {
    const isTimeout = err instanceof DOMException && err.name === "TimeoutError";
    return NextResponse.json(
      {
        error: {
          code: isTimeout ? "AI_TIMEOUT" : "AI_BACKEND_UNAVAILABLE",
          message: isTimeout
            ? "Le backend IA ne répond pas (timeout)."
            : "Backend IA indisponible (vérifiez qu'il est démarré).",
        },
      },
      { status: 503 }
    );
  }
}
