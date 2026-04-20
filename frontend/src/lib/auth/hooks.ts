/**
 * lib/auth/hooks.ts — Auth hooks: useAuth, usePermission, useCurrentUser
 * Modifications : login pose le cookie access_token via /api/auth/access-cookie ; logout délègue au store async (anciennes lignes ~37–61).
 */

"use client";

import { useCallback } from "react";
import Cookies from "js-cookie";
import { useAuthStore } from "./store";
import { loginApi } from "@/lib/api/auth";
import type { Permission, Role, ROLE_PERMISSIONS } from "@/types";
import { ROLE_PERMISSIONS as PERMS } from "@/types";

export function useCurrentUser() {
  return useAuthStore((s) => s.user);
}

export function useIsAuthenticated() {
  return useAuthStore((s) => s.isAuthenticated);
}

export function usePermission(permission: Permission): boolean {
  const user = useCurrentUser();
  if (!user) return false;
  return PERMS[user.role]?.includes(permission) ?? false;
}

export function useHasRole(...roles: Role[]): boolean {
  const user = useCurrentUser();
  if (!user) return false;
  return roles.includes(user.role);
}

export function useAuth() {
  const { setAuth, logout: storeLogout, isLoading, isAuthenticated, user } = useAuthStore();

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginApi(email, password);
      setAuth(res.user, res.access_token);
      Cookies.set("has_refresh_token", "1", { sameSite: "lax", path: "/" });
      Cookies.set("refresh_token", res.refresh_token, { sameSite: "lax", path: "/" });
      await fetch("/api/auth/access-cookie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ access_token: res.access_token }),
      });
      return res.user;
    },
    [setAuth]
  );

  const logout = useCallback(async () => {
    await storeLogout();
  }, [storeLogout]);

  return { login, logout, isLoading, isAuthenticated, user };
}
