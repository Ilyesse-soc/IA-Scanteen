import { NextResponse } from "next/server";

const API_BASE_URL = process.env.API_URL || "http://dashboard-api:8000/api";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_BODY", message: "Corps de requete invalide." } },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => null);

    if (!upstream.ok) {
      return NextResponse.json(
        data ?? { error: { code: "LOGIN_FAILED", message: "Connexion impossible." } },
        { status: upstream.status }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "AUTH_BACKEND_UNREACHABLE",
          message: "Le service de connexion est indisponible. Reessayez dans quelques secondes.",
        },
      },
      { status: 503 }
    );
  }
}
