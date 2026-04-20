/**
 * app/api/auth/clear-cookies/route.ts — Supprime les cookies d’auth (refresh échoué, etc.).
 * Fichier nouveau (aucune ligne modifiée par rapport à une version précédente).
 */

import { NextResponse } from "next/server";

function clearAuthCookies(res: NextResponse) {
  res.cookies.delete("access_token");
  res.cookies.delete("refresh_token");
  res.cookies.delete("has_refresh_token");
  return res;
}

export async function POST() {
  return clearAuthCookies(NextResponse.json({ ok: true }));
}
