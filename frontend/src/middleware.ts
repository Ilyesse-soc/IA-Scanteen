/**
 * middleware.ts — JWT + permissions de route (aligné sur lib/navigation ROUTE_PERMISSIONS).
 * Modifications : réécriture complète ; ancienne logique = contrôle du seul cookie has_refresh_token (~lignes 1–24).
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth/jwt";
import { ROUTE_PERMISSIONS } from "@/lib/navigation";
import type { Role } from "@/types";

const PUBLIC_PREFIXES = ["/login", "/accept-invite"] as const;

function pathMatchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

async function tryRefresh(request: NextRequest) {
  if (!request.cookies.get("refresh_token")?.value) return null;

  const refreshUrl = new URL("/api/auth/refresh", request.url);
  const res = await fetch(refreshUrl, {
    method: "POST",
    headers: {
      cookie: request.headers.get("cookie") ?? "",
    },
  });

  if (!res.ok) return null;

  const raw = (await res.json()) as { access_token?: string };
  if (typeof raw.access_token !== "string") return null;

  const payload = await verifyToken(raw.access_token);
  if (!payload) return null;

  const setCookieHeaders =
    typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];

  return { payload, setCookieHeaders };
}

function appendSetCookies(res: NextResponse, headers: string[]) {
  for (const c of headers) {
    res.headers.append("Set-Cookie", c);
  }
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  let setCookieHeaders: string[] = [];

  const token = request.cookies.get("access_token")?.value ?? null;
  let payload = token ? await verifyToken(token) : null;

  if (!payload) {
    const refreshed = await tryRefresh(request);
    if (refreshed) {
      payload = refreshed.payload;
      setCookieHeaders = refreshed.setCookieHeaders;
    }
  }

  if (!payload) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = payload.role as Role;

  for (const [route, allowedRoles] of Object.entries(ROUTE_PERMISSIONS)) {
    if (pathMatchesRoute(pathname, route) && !allowedRoles.includes(role)) {
      const dash = new URL("/", request.url);
      dash.searchParams.set("error", "unauthorized");
      const res = NextResponse.redirect(dash);
      appendSetCookies(res, setCookieHeaders);
      return res;
    }
  }

  const res = NextResponse.next();
  appendSetCookies(res, setCookieHeaders);
  return res;
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|.*\\..*).*)"],
};
