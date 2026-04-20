/**
 * app/api/auth/logout/route.ts — Proxy logout FastAPI + suppression des cookies d’auth.
 * Fichier nouveau (aucune ligne modifiée par rapport à une version précédente).
 */

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.API_URL || "http://localhost:8002/api";

function clearAuthCookies(res: NextResponse) {
  res.cookies.delete("access_token");
  res.cookies.delete("refresh_token");
  res.cookies.delete("has_refresh_token");
  return res;
}

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refresh_token")?.value;
  const authHeader = request.headers.get("authorization");

  try {
    if (refreshToken && authHeader?.startsWith("Bearer ")) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    }
  } catch {
    /* déconnexion locale même si l’API échoue */
  }

  return clearAuthCookies(NextResponse.json({ ok: true }));
}
