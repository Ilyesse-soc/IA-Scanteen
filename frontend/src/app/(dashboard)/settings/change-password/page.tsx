/**
 * app/(dashboard)/settings/change-password/page.tsx — Changement obligatoire (comptes sans SMTP)
 *
 * Changements : nouvelle page, indicateur de force, PATCH /users/me/password, mise à jour du store auth.
 */

"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { changeOwnPasswordApi } from "@/lib/api/users";
import { extractApiError } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/store";

const schema = z
  .object({
    new_password: z.string().min(8, "Au moins 8 caractères"),
    confirm_password: z.string().min(8, "Au moins 8 caractères"),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirm_password"],
  });

type FormValues = z.infer<typeof schema>;

function strengthLabel(pw: string): "weak" | "medium" | "strong" {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  if (score <= 2) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}

const STRENGTH_UI = {
  weak: { label: "Faible", className: "bg-destructive/20 text-destructive" },
  medium: { label: "Moyen", className: "bg-amber-500/20 text-amber-800 dark:text-amber-200" },
  strong: { label: "Fort", className: "bg-primary/20 text-primary" },
} as const;

export default function ChangePasswordPage() {
  const setUser = useAuthStore((s) => s.setUser);
  const user = useAuthStore((s) => s.user);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { new_password: "", confirm_password: "" },
  });

  const pw = watch("new_password") ?? "";
  const strength = useMemo(() => strengthLabel(pw), [pw]);
  const strengthMeta = STRENGTH_UI[strength];

  const onSubmit = async (data: FormValues) => {
    try {
      const updated = await changeOwnPasswordApi({
        new_password: data.new_password,
        confirm_password: data.confirm_password,
      });
      setUser(updated);
      toast.success("Mot de passe mis à jour");
      window.location.href = "/";
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-6 text-primary">
          <Shield size={28} strokeWidth={2} />
          <h1 className="font-[var(--font-sora)] text-xl font-bold text-foreground">
            Nouveau mot de passe
          </h1>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          {user?.must_change_password
            ? "Pour des raisons de sécurité, vous devez définir un nouveau mot de passe avant d’accéder au tableau de bord."
            : "Choisissez un mot de passe sécurisé."}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="bg-card rounded-2xl border border-border p-6 shadow-lg space-y-4">
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Nouveau mot de passe
            </label>
            <div className="relative">
              <input
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 pr-10 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                {...register("new_password")}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {pw.length > 0 && (
              <p className={`mt-2 inline-flex text-xs font-semibold px-2 py-0.5 rounded-md ${strengthMeta.className}`}>
                {strengthMeta.label}
              </p>
            )}
            {errors.new_password && (
              <p className="text-xs text-destructive mt-1">{errors.new_password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Confirmer le mot de passe
            </label>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 pr-10 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                {...register("confirm_password")}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.confirm_password && (
              <p className="text-xs text-destructive mt-1">{errors.confirm_password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm hover:bg-accent disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Enregistrement…
              </>
            ) : (
              "Enregistrer et continuer"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
