/**
 * components/members/InviteModal.tsx — Modal for inviting members with multi-email chips
 *
 * Changements : support réponse sans SMTP (création compte + callback onCredentialsCreated),
 * toasts adaptés, invalidation cache users / invitations selon le mode.
 */

"use client";

import { useState, useRef, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X, UserPlus, Mail, AlertTriangle, Check } from "lucide-react";
import { RoleBadge } from "./RoleBadge";
import { createInvitationApi, isUserCreatedNoSmtpResponse } from "@/lib/api/invitations";
import { extractApiError } from "@/lib/api/client";
import type { CredentialLine } from "./CredentialsModal";
import {
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  PERMISSION_LABELS,
  type Role,
  type Permission,
} from "@/types";

interface InviteModalProps {
  readonly onClose: () => void;
  /** Appelé après création immédiate (SMTP désactivé côté API) pour afficher la pop-in identifiants */
  readonly onCredentialsCreated?: (lines: CredentialLine[]) => void;
}

const ROLES: Role[] = ["admin", "predictor", "reader"];

function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

export function InviteModal({ onClose, onCredentialsCreated }: InviteModalProps) {
  const [emailInput, setEmailInput] = useState("");
  const [emails, setEmails] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState<Role>("reader");
  const [error, setError] = useState("");
  const [emailErrors, setEmailErrors] = useState<Record<string, string>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const addEmail = useCallback(() => {
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!isValidEmail(trimmed)) {
      setError("Email invalide");
      return;
    }
    if (emails.includes(trimmed)) {
      setError("Email déjà ajouté");
      return;
    }
    setEmails((prev) => [...prev, trimmed]);
    setEmailInput("");
    setError("");
  }, [emailInput, emails]);

  const removeEmail = (e: string) => setEmails((prev) => prev.filter((x) => x !== e));

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const targets = emails.length > 0 ? emails : emailInput.trim() ? [emailInput.trim().toLowerCase()] : [];
      if (targets.length === 0) {
        throw new Error("NO_EMAILS");
      }

      const errors: Record<string, string> = {};
      const results = await Promise.allSettled(
        targets.map((email) => createInvitationApi(email, selectedRole))
      );

      let successCount = 0;
      const credLines: CredentialLine[] = [];

      for (let i = 0; i < results.length; i++) {
        const result = results[i];
        if (result.status === "fulfilled") {
          successCount++;
          const data = result.value;
          if (isUserCreatedNoSmtpResponse(data)) {
            credLines.push({
              email: data.credentials.email,
              password: data.credentials.password,
              role: data.user.role,
            });
          }
        } else {
          const apiErr = extractApiError(result.reason);
          errors[targets[i]] = apiErr.message;
        }
      }

      if (Object.keys(errors).length > 0) {
        setEmailErrors(errors);
        toast.error("Certaines adresses n’ont pas pu être traitées.");
      }

      if (credLines.length > 0) {
        queryClient.invalidateQueries({ queryKey: ["users"] });
        toast.success(
          credLines.length === 1 ? "Compte créé avec succès" : `${credLines.length} comptes créés`
        );
        onCredentialsCreated?.(credLines);
        onClose();
      } else if (successCount > 0) {
        queryClient.invalidateQueries({ queryKey: ["invitations"] });
        toast.success(
          successCount === 1 ? "Invitation envoyée" : `${successCount} invitations envoyées`
        );
        if (Object.keys(errors).length === 0) {
          onClose();
        }
      }
    },
    onError: (err) => {
      if (err instanceof Error && err.message === "NO_EMAILS") {
        setError("Ajoutez au moins un email");
      } else {
        toast.error("Erreur lors de l'envoi des invitations");
      }
    },
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-card rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto border border-border">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-[var(--font-sora)] font-bold text-lg text-foreground">
              Inviter des membres
            </h2>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Ajoutez des collaborateurs à votre espace
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors duration-200"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Email input */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Adresses email
            </label>
            <div className="flex flex-wrap items-center gap-1.5 p-2 border border-border rounded-xl bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all duration-200 min-h-[44px]">
              {emails.map((e) => (
                <span
                  key={e}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13px] font-medium ${
                    emailErrors[e]
                      ? "bg-destructive/10 text-destructive"
                      : "bg-muted text-foreground"
                  }`}
                >
                  <Mail size={12} className="text-muted-foreground" />
                  {e}
                  <button
                    type="button"
                    onClick={() => {
                      removeEmail(e);
                      setEmailErrors((prev) => {
                        const next = { ...prev };
                        delete next[e];
                        return next;
                      });
                    }}
                    className="ml-0.5 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                type="email"
                className="flex-1 min-w-[180px] text-sm text-foreground placeholder:text-muted-foreground outline-none bg-transparent py-1 px-1"
                placeholder={emails.length === 0 ? "Entrez un email et appuyez Entrée..." : "Ajouter un autre email..."}
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  setError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addEmail();
                  }
                }}
              />
            </div>
            {error && (
              <p className="text-xs text-destructive mt-1.5 flex items-center gap-1">
                <AlertTriangle size={12} /> {error}
              </p>
            )}
            {Object.entries(emailErrors).map(([email, msg]) => (
              <p key={email} className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertTriangle size={12} /> {email}: {msg}
              </p>
            ))}
          </div>

          {/* Role selector */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Rôle attribué
            </label>
            <div className="space-y-2">
              {ROLES.map((r) => {
                const meta = ROLE_LABELS[r];
                const selected = r === selectedRole;
                const perms = ROLE_PERMISSIONS[r];
                return (
                  <button
                    key={r}
                    type="button"
                    className={`w-full text-left p-3.5 rounded-xl border-2 transition-all duration-200 cursor-pointer ${
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-muted-foreground/30 bg-card"
                    }`}
                    onClick={() => setSelectedRole(r)}
                  >
                    <div className="flex items-center justify-between">
                      <RoleBadge role={r} />
                      {selected && (
                        <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                          <Check size={12} className="text-white" />
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-muted-foreground mt-1.5 leading-snug">
                      {meta.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {(["read_data", "upload_data", "run_prediction", "manage_users", "settings"] as Permission[]).map((p) => {
                        const allowed = perms.includes(p);
                        return (
                          <span
                            key={p}
                            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                              allowed
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground line-through"
                            }`}
                          >
                            {allowed ? <Check size={10} /> : <X size={10} />}
                            {PERMISSION_LABELS[p]}
                          </span>
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted rounded-lg transition-colors duration-200"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => inviteMutation.mutate()}
            disabled={inviteMutation.isPending || (emails.length === 0 && !emailInput.trim())}
            className="px-5 py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2"
          >
            <UserPlus size={16} />
            {inviteMutation.isPending
              ? "Traitement…"
              : emails.length > 1
                ? `Inviter ${emails.length} personnes`
                : "Inviter"}
          </button>
        </div>
      </div>
    </div>
  );
}
