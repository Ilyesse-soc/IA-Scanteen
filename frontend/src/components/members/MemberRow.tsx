/**
 * components/members/MemberRow.tsx — Single member row with inline role dropdown + actions
 */

"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronDown, Check, MoreHorizontal, Trash2, UserX, UserCheck, Copy, CheckCircle, Clock } from "lucide-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { RoleBadge } from "./RoleBadge";
import { DeleteConfirmation } from "./DeleteConfirmation";
import { updateUserRoleApi, updateUserStatusApi, deleteUserApi } from "@/lib/api/users";
import { useCurrentUser } from "@/lib/auth/hooks";
import { ROLE_LABELS, type Role, type User } from "@/types";

interface MemberRowProps {
  readonly member: User;
  readonly isAdmin: boolean;
}

const ROLES: Role[] = ["admin", "predictor", "reader"];

function StatusBadge({ status }: { readonly status: string }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 text-primary border border-primary/20">
        <span className="w-1.5 h-1.5 rounded-full bg-primary" /> Actif
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-700 border border-amber-200">
        <Clock size={10} /> En attente
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-destructive/10 text-destructive border border-destructive/20">
      <UserX size={10} /> Suspendu
    </span>
  );
}

export function MemberRow({ member, isAdmin }: MemberRowProps) {
  const currentUser = useCurrentUser();
  const queryClient = useQueryClient();
  const isSelf = currentUser?.ulid === member.ulid;

  const [roleOpen, setRoleOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  const roleRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (roleRef.current && !roleRef.current.contains(e.target as Node)) setRoleOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const roleMutation = useMutation({
    mutationFn: (role: Role) => updateUserRoleApi(member.ulid, role),
    onMutate: async (newRole) => {
      await queryClient.cancelQueries({ queryKey: ["users"] });
      const prev = queryClient.getQueryData(["users"]);
      queryClient.setQueryData(["users"], (old: unknown) => {
        if (!old || typeof old !== "object") return old;
        const data = old as { items: User[] };
        return {
          ...data,
          items: data.items.map((u: User) =>
            u.ulid === member.ulid ? { ...u, role: newRole } : u
          ),
        };
      });
      return { prev };
    },
    onError: (_err, _role, context) => {
      if (context?.prev) queryClient.setQueryData(["users"], context.prev);
      toast.error("Erreur lors du changement de rôle");
    },
    onSuccess: () => {
      toast.success(`Rôle de ${member.full_name} mis à jour`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: "active" | "suspended") => updateUserStatusApi(member.ulid, status),
    onSuccess: () => {
      toast.success(`Statut de ${member.full_name} mis à jour`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: () => toast.error("Erreur lors du changement de statut"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteUserApi(member.ulid),
    onSuccess: () => {
      toast.success(`${member.full_name} a été supprimé`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setDeleting(false);
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const copyEmail = () => {
    navigator.clipboard.writeText(member.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="px-5 py-3.5 flex items-center gap-4 border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors duration-150 group">
      <UserAvatar name={member.full_name} color={member.avatar_color} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">{member.full_name}</p>
        <button
          type="button"
          className="text-[13px] text-muted-foreground truncate flex items-center gap-1 hover:text-primary transition-colors duration-200"
          onClick={copyEmail}
        >
          {member.email}
          {copied ? (
            <CheckCircle size={12} className="text-primary" />
          ) : (
            <Copy size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
          )}
        </button>
      </div>

      {/* Role dropdown */}
      <div ref={roleRef} className="relative">
        {isAdmin && !isSelf ? (
          <button
            type="button"
            onClick={() => setRoleOpen(!roleOpen)}
            className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80 transition-opacity duration-200"
          >
            <RoleBadge role={member.role} />
            <ChevronDown
              size={14}
              className={`text-muted-foreground transition-transform duration-200 ${roleOpen ? "rotate-180" : ""}`}
            />
          </button>
        ) : (
          <RoleBadge role={member.role} />
        )}

        {roleOpen && (
          <div className="absolute top-full left-0 mt-1 w-72 bg-card rounded-xl border border-border shadow-lg z-50 py-1 animate-in fade-in slide-in-from-top-1 duration-150">
            {ROLES.map((r) => {
              const meta = ROLE_LABELS[r];
              const selected = r === member.role;
              return (
                <button
                  key={r}
                  type="button"
                  className={`w-full text-left px-3 py-2.5 flex items-start gap-3 transition-colors duration-150 cursor-pointer ${
                    selected ? "bg-muted" : "hover:bg-muted/50"
                  }`}
                  onClick={() => {
                    roleMutation.mutate(r);
                    setRoleOpen(false);
                  }}
                >
                  <div className="pt-0.5">
                    <RoleBadge role={r} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] text-muted-foreground leading-snug">{meta.description}</p>
                  </div>
                  {selected && <Check size={16} className="text-primary shrink-0 mt-0.5" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <StatusBadge status={member.status} />

      <span className="text-[13px] text-muted-foreground w-28 text-right shrink-0 hidden md:block">
        {formatDistanceToNow(new Date(member.created_at), { addSuffix: true, locale: fr })}
      </span>

      {/* Actions */}
      <div className="w-24 flex justify-end shrink-0">
        {deleting ? (
          <DeleteConfirmation
            name={member.full_name}
            onConfirm={() => deleteMutation.mutate()}
            onCancel={() => setDeleting(false)}
            loading={deleteMutation.isPending}
          />
        ) : isAdmin && !isSelf ? (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 rounded-lg text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted hover:text-foreground transition-all duration-200"
            >
              <MoreHorizontal size={16} />
            </button>

            {menuOpen && (
              <div className="absolute top-full right-0 mt-1 w-48 bg-card rounded-xl border border-border shadow-lg z-50 py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                {member.status === "active" ? (
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors text-amber-600"
                    onClick={() => {
                      statusMutation.mutate("suspended");
                      setMenuOpen(false);
                    }}
                  >
                    <UserX size={14} /> Suspendre
                  </button>
                ) : (
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors text-primary"
                    onClick={() => {
                      statusMutation.mutate("active");
                      setMenuOpen(false);
                    }}
                  >
                    <UserCheck size={14} /> Réactiver
                  </button>
                )}
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors text-destructive"
                  onClick={() => {
                    setDeleting(true);
                    setMenuOpen(false);
                  }}
                >
                  <Trash2 size={14} /> Supprimer
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
