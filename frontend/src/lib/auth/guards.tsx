/**
 * lib/auth/guards.ts — PermissionGate component + withAuth HOC
 */

"use client";

import { type ComponentType, type ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "./store";
import { usePermission, useIsAuthenticated } from "./hooks";
import type { Permission } from "@/types";

interface PermissionGateProps {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGate({ permission, children, fallback }: PermissionGateProps) {
  const allowed = usePermission(permission);
  if (!allowed) return fallback ?? null;
  return <>{children}</>;
}

export function withAuth<P extends object>(Component: ComponentType<P>): ComponentType<P> {
  function AuthenticatedComponent(props: P) {
    const isAuthenticated = useIsAuthenticated();
    const isLoading = useAuthStore((s) => s.isLoading);
    const router = useRouter();

    useEffect(() => {
      if (!isLoading && !isAuthenticated) {
        router.replace("/login");
      }
    }, [isLoading, isAuthenticated, router]);

    if (isLoading) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }

    if (!isAuthenticated) return null;

    return <Component {...props} />;
  }

  AuthenticatedComponent.displayName = `withAuth(${Component.displayName || Component.name || "Component"})`;
  return AuthenticatedComponent;
}
