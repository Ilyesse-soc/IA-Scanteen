/**
 * components/members/PendingInvitations.tsx — Section showing pending invitations
 */

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { Clock, Mail, Trash2 } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import { deleteInvitationApi } from "@/lib/api/invitations";
import type { Invitation } from "@/types";

interface PendingInvitationsProps {
  readonly invitations: Invitation[];
  readonly isAdmin: boolean;
}

export function PendingInvitations({ invitations, isAdmin }: PendingInvitationsProps) {
  const pending = invitations.filter((i) => i.status === "pending");
  const queryClient = useQueryClient();

  const revokeMutation = useMutation({
    mutationFn: deleteInvitationApi,
    onSuccess: () => {
      toast.success("Invitation révoquée");
      queryClient.invalidateQueries({ queryKey: ["invitations"] });
    },
    onError: () => toast.error("Erreur lors de la révocation"),
  });

  if (pending.length === 0) return null;

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="px-5 py-3 bg-amber-500/5 border-b border-amber-200/30">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 flex items-center gap-1">
          <Clock size={12} /> Invitations en attente · {pending.length}
        </span>
      </div>

      {pending.map((inv) => (
        <div
          key={inv.ulid}
          className="px-5 py-3.5 flex items-center gap-4 border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors duration-150 group"
        >
          <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
            <Mail size={16} />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{inv.email}</p>
            <p className="text-[13px] text-muted-foreground truncate">
              Invité par {inv.invited_by_name ?? "—"} ·{" "}
              {formatDistanceToNow(new Date(inv.created_at), { addSuffix: true, locale: fr })}
            </p>
          </div>

          <RoleBadge role={inv.role} />

          <span className="text-[12px] text-muted-foreground hidden md:block">
            Expire {formatDistanceToNow(new Date(inv.expires_at), { addSuffix: true, locale: fr })}
          </span>

          {isAdmin && (
            <button
              type="button"
              onClick={() => revokeMutation.mutate(inv.ulid)}
              disabled={revokeMutation.isPending}
              className="p-1.5 rounded-lg text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive transition-all duration-200"
              title="Révoquer l'invitation"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
