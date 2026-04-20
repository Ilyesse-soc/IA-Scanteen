/**
 * lib/providers.tsx — QueryClientProvider + Toaster + Auth initializer
 */

"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import Cookies from "js-cookie";
import { useAuthStore } from "@/lib/auth/store";

function AuthInitializer({ children }: { children: ReactNode }) {
  const { setAuth, setLoading, logout } = useAuthStore();

  useEffect(() => {
    const init = async () => {
      const hasToken = Cookies.get("has_refresh_token");
      if (!hasToken) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
        if (!res.ok) throw new Error("refresh failed");
        const data = await res.json();
        setAuth(data.user, data.access_token);
      } catch {
        await fetch("/api/auth/clear-cookies", { method: "POST", credentials: "include" });
        await logout();
      }
    };
    init();
  }, [setAuth, setLoading, logout]);

  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error: unknown) => {
              const status = (error as { response?: { status?: number } })?.response?.status;
              if (status && status >= 400 && status < 500) return false;
              return failureCount < 3;
            },
          },
          mutations: {
            retry: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthInitializer>
        {children}
        <Toaster
          position="top-right"
          richColors
          toastOptions={{
            style: { fontFamily: "var(--font-inter)" },
          }}
        />
      </AuthInitializer>
    </QueryClientProvider>
  );
}
