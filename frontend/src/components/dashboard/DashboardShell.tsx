/**
 * components/dashboard/DashboardShell.tsx — Layout dashboard + garde MDP + rôle + session.
 * Modifications : redirection /login si pas d’utilisateur après chargement ; garde isPathAllowedForRole (effet fusionné avec must_change_password).
 */

"use client";

import { type ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { MelissaAssistant } from "@/components/dashboard/MelissaAssistant";
import { useAuthStore } from "@/lib/auth/store";
import { isPathAllowedForRole } from "@/lib/navigation";

const CHANGE_PASSWORD_PATH = "/settings/change-password";

export function DashboardShell({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const must = user.must_change_password === true;
    if (must && pathname !== CHANGE_PASSWORD_PATH) {
      router.replace(CHANGE_PASSWORD_PATH);
      return;
    }
    if (!isPathAllowedForRole(pathname, user.role)) {
      router.replace("/?error=unauthorized");
    }
  }, [isLoading, user, pathname, router]);

  return (
    <div className="flex min-h-screen">
      <AppSidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        {children}
        <MelissaAssistant />
      </div>
    </div>
  );
}
