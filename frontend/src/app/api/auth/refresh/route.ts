/**
 * app/api/auth/refresh/route.ts — Proxy refresh token via httpOnly cookie
 * Modifications : cookie httpOnly access_token (aligné durée ~15 min, lignes après NextResponse.json).
 */

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_BASE_URL = process.env.API_URL || "http://localhost:8002/api";

function shouldUseSecureCookie(request: Request): boolean {
  const url = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto = forwardedProto || url.protocol.replace(":", "");
  return proto === "https";
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get("refresh_token")?.value;

  if (!refreshToken) {
    return NextResponse.json(
      { error: { code: "NO_REFRESH_TOKEN", message: "No refresh token found." } },
      { status: 401 }
    );
  }

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    const data = await res.json();

    if (!res.ok) {
      cookieStore.delete("refresh_token");
      cookieStore.delete("has_refresh_token");
      return NextResponse.json(data, { status: res.status });
    }

    const response = NextResponse.json({
      access_token: data.access_token,
      user: data.user,
    });

    const accessMaxAge = 15 * 60;
    response.cookies.set("access_token", data.access_token, {
      httpOnly: true,
      secure: shouldUseSecureCookie(request),
      sameSite: "lax",
      path: "/",
      maxAge: accessMaxAge,
    });

    response.cookies.set("refresh_token", data.refresh_token, {
      httpOnly: true,
      secure: shouldUseSecureCookie(request),
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    response.cookies.set("has_refresh_token", "1", {
      httpOnly: false,
      secure: shouldUseSecureCookie(request),
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: { code: "REFRESH_FAILED", message: "Failed to refresh token." } },
      { status: 500 }
    );
  }
}
