/**
 * app/(dashboard)/layout.tsx — Dashboard layout with sidebar
 *
 * Changements : shell client avec garde must_change_password (redirection vers changement MDP).
 */

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <DashboardShell>{children}</DashboardShell>;
}
