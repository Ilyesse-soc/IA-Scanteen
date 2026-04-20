/**
 * lib/navigation.ts — Navigation déclarative par rôle + règles de routes (sync avec middleware).
 * Fichier nouveau (aucune ligne modifiée par rapport à une version précédente).
 */

import type { Role } from "@/types";

export type NavIconId = "home" | "cpu" | "utensils" | "database" | "users" | "book-open" | "package";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIconId;
  allowedRoles: Role[];
};

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: "home",
    allowedRoles: ["admin", "predictor", "reader"],
  },
  {
    label: "Menus",
    href: "/menu",
    icon: "book-open",
    allowedRoles: ["admin", "predictor", "reader"],
  },
  {
    label: "Prédiction IA",
    href: "/predictions",
    icon: "cpu",
    allowedRoles: ["admin", "predictor"],
  },
  {
    label: "Écran cantine",
    href: "/display",
    icon: "utensils",
    allowedRoles: ["admin"],
  },
  {
    label: "Stocks",
    href: "/stocks",
    icon: "package",
    allowedRoles: ["admin"],
  },
  {
    label: "Base de données",
    href: "/database",
    icon: "database",
    allowedRoles: ["admin"],
  },
  {
    label: "Gestion des accès",
    href: "/settings/members",
    icon: "users",
    allowedRoles: ["admin"],
  },
];

export function getNavItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.allowedRoles.includes(role));
}

/** Préfixe de chemin → rôles autorisés (hors `/` dashboard et pages non listées pour les rôles authentifiés). */
export const ROUTE_PERMISSIONS: Record<string, readonly Role[]> = {
  "/predictions": ["admin", "predictor"],
  "/menu": ["admin", "predictor", "reader"],
  "/display": ["admin"],
  "/stocks": ["admin"],
  "/database": ["admin"],
  "/settings/members": ["admin"],
};

function pathMatchesRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isPathAllowedForRole(pathname: string, role: Role): boolean {
  for (const [route, allowedRoles] of Object.entries(ROUTE_PERMISSIONS)) {
    if (pathMatchesRoute(pathname, route) && !allowedRoles.includes(role)) {
      return false;
    }
  }
  return true;
}
