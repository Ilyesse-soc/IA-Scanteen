/**
 * lib/auth/store.ts — Zustand auth store
 * Modifications : signature create (set, get) ; logout async, appel /api/auth/logout, nettoyage cookies + redirection (anciennes lignes ~36–37).
 */

import Cookies from "js-cookie";
import { create } from "zustand";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string) => void;
  setUser: (user: User) => void;
  setAccessToken: (accessToken: string) => void;
  setLoading: (loading: boolean) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,

  setAuth: (user, accessToken) =>
    set({ user, accessToken, isAuthenticated: true, isLoading: false }),

  setUser: (user) => set({ user }),

  setAccessToken: (accessToken) => set({ accessToken }),

  setLoading: (isLoading) => set({ isLoading }),

  logout: async () => {
    try {
      const accessToken = get().accessToken;
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: {
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        credentials: "include",
      });
    } catch {
      /* on déconnecte quand même côté client */
    } finally {
      set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
      Cookies.remove("has_refresh_token", { path: "/" });
      Cookies.remove("refresh_token", { path: "/" });
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
  },
}));
