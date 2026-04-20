/**
 * components/members/MembersList.tsx — Table of active members
 */

"use client";

import { MemberRow } from "./MemberRow";
import type { User } from "@/types";

interface MembersListProps {
  readonly members: User[];
  readonly isAdmin: boolean;
}

export function MembersList({ members, isAdmin }: MembersListProps) {
  const active = members.filter((m) => m.status === "active");
  const suspended = members.filter((m) => m.status === "suspended");

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      {/* Active */}
      {active.length > 0 && (
        <div>
          <div className="px-5 py-2 bg-muted/50">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Membres actifs · {active.length}
            </span>
          </div>
          {active.map((m) => (
            <MemberRow key={m.ulid} member={m} isAdmin={isAdmin} />
          ))}
        </div>
      )}

      {/* Suspended */}
      {suspended.length > 0 && (
        <div>
          <div className="px-5 py-2 bg-destructive/5 border-y border-destructive/10">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-destructive flex items-center gap-1">
              Comptes suspendus · {suspended.length}
            </span>
          </div>
          {suspended.map((m) => (
            <MemberRow key={m.ulid} member={m} isAdmin={isAdmin} />
          ))}
        </div>
      )}

      {active.length === 0 && suspended.length === 0 && (
        <div className="px-5 py-12 text-center text-muted-foreground text-sm">
          Aucun membre trouvé.
        </div>
      )}
    </div>
  );
}
