/**
 * components/members/PermissionsMatrix.tsx — Role permissions recap table
 */

"use client";

import { useState } from "react";
import { ChevronDown, Check, X, Eye, Upload, Brain, Users, Settings } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import { ROLE_PERMISSIONS, PERMISSION_LABELS, type Role, type Permission } from "@/types";

const ROLES: Role[] = ["admin", "predictor", "reader"];

const PERM_ICONS: Record<Permission, typeof Eye> = {
  read_data: Eye,
  upload_data: Upload,
  run_prediction: Brain,
  manage_users: Users,
  settings: Settings,
};

const ALL_PERMISSIONS: Permission[] = [
  "read_data",
  "upload_data",
  "run_prediction",
  "manage_users",
  "settings",
];

export function PermissionsMatrix() {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <button
        type="button"
        className="w-full px-5 py-4 flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors duration-200"
        onClick={() => setOpen(!open)}
      >
        <div>
          <h3 className="font-[var(--font-sora)] font-bold text-[15px] text-foreground text-left">
            Matrice des permissions
          </h3>
          <p className="text-[13px] text-muted-foreground mt-0.5 text-left">
            Récapitulatif des accès par rôle
          </p>
        </div>
        <ChevronDown
          size={18}
          className={`text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-border overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-5 py-3">
                  Permission
                </th>
                {ROLES.map((r) => (
                  <th key={r} className="text-center px-4 py-3">
                    <RoleBadge role={r} size="sm" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_PERMISSIONS.map((perm) => {
                const Icon = PERM_ICONS[perm];
                return (
                  <tr
                    key={perm}
                    className="border-t border-border hover:bg-muted/30 transition-colors duration-150"
                  >
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2 text-sm text-foreground">
                        <Icon size={15} className="text-muted-foreground" />
                        {PERMISSION_LABELS[perm]}
                      </span>
                    </td>
                    {ROLES.map((r) => (
                      <td key={r} className="text-center px-4 py-3">
                        {ROLE_PERMISSIONS[r].includes(perm) ? (
                          <span className="inline-flex w-6 h-6 rounded-full bg-primary/10 items-center justify-center">
                            <Check size={14} className="text-primary" />
                          </span>
                        ) : (
                          <span className="inline-flex w-6 h-6 rounded-full bg-destructive/10 items-center justify-center">
                            <X size={14} className="text-destructive/60" />
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
