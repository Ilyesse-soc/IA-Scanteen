/**
 * app/api/auth/access-cookie/route.ts — Pose le cookie httpOnly access_token (login client).
 * Fichier nouveau (aucune ligne modifiée par rapport à une version précédente).
 */

import { NextResponse } from "next/server";

const ACCESS_MAX_AGE = 15 * 60;

function shouldUseSecureCookie(request: Request): boolean {
  const url = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto = forwardedProto || url.protocol.replace(":", "");
  return proto === "https";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: "INVALID_BODY", message: "Invalid JSON." } }, { status: 400 });
  }

  const access_token =
    typeof body === "object" && body !== null && "access_token" in body
      ? (body as { access_token?: unknown }).access_token
      : undefined;

  if (typeof access_token !== "string" || !access_token) {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "access_token manquant." } },
      { status: 400 }
    );
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("access_token", access_token, {
    httpOnly: true,
    secure: shouldUseSecureCookie(request),
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_MAX_AGE,
  });
  return res;
}
