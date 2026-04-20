/**
 * components/members/RoleBadge.tsx — Colored badge per role
 */

"use client";

import { ROLE_LABELS, type Role } from "@/types";
import { Shield } from "lucide-react";

interface RoleBadgeProps {
  readonly role: Role;
  readonly size?: "sm" | "md";
}

export function RoleBadge({ role, size = "md" }: RoleBadgeProps) {
  const meta = ROLE_LABELS[role];
  const sizeClasses = size === "sm" ? "text-[10px] px-2 py-0.5" : "text-xs px-2.5 py-0.5";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium border ${sizeClasses}`}
      style={{
        backgroundColor: `${meta.color}15`,
        color: meta.color,
        borderColor: `${meta.color}30`,
      }}
    >
      <Shield size={size === "sm" ? 10 : 11} />
      {meta.label}
    </span>
  );
}
