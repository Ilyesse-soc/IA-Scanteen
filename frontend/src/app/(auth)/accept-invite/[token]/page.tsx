/**
 * app/(auth)/accept-invite/[token]/page.tsx — Accept invitation page
 */

"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Leaf, Eye, EyeOff, Loader2, CheckCircle } from "lucide-react";
import { acceptInvitationApi } from "@/lib/api/invitations";
import { extractApiError } from "@/lib/api/client";

const acceptSchema = z
  .object({
    full_name: z.string().min(1, "Nom complet requis").max(255),
    password: z.string().min(8, "8 caractères minimum").max(255),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Les mots de passe ne correspondent pas",
    path: ["confirmPassword"],
  });

type AcceptForm = z.infer<typeof acceptSchema>;

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptForm>({
    resolver: zodResolver(acceptSchema),
  });

  const onSubmit = async (data: AcceptForm) => {
    try {
      await acceptInvitationApi(params.token, data.full_name, data.password);
      setSuccess(true);
      toast.success("Compte créé avec succès !");
      setTimeout(() => router.push("/login"), 3000);
    } catch (err) {
      const apiErr = extractApiError(err);
      toast.error(apiErr.message);
    }
  };

  if (success) {
    return (
      <div className="w-full max-w-md text-center">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mx-auto mb-6">
          <CheckCircle size={32} />
        </div>
        <h1 className="font-[var(--font-sora)] text-xl font-bold text-foreground mb-2">
          Compte créé !
        </h1>
        <p className="text-muted-foreground text-sm mb-6">
          Vous allez être redirigé vers la page de connexion...
        </p>
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-md">
      {/* Logo */}
      <div className="flex items-center justify-center gap-2 mb-8">
        <div className="w-11 h-11 bg-primary rounded-xl flex items-center justify-center text-primary-foreground">
          <Leaf size={22} strokeWidth={2} />
        </div>
        <span className="font-[var(--font-sora)] font-bold text-2xl tracking-tight text-foreground">
          Smart<span className="text-primary">Canteen</span>
        </span>
      </div>

      {/* Card */}
      <div className="bg-card rounded-2xl border border-border p-8 shadow-lg">
        <div className="text-center mb-6">
          <h1 className="font-[var(--font-sora)] text-xl font-bold text-foreground">
            Créez votre compte
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Complétez vos informations pour rejoindre SmartCanteen
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Full name */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Nom complet
            </label>
            <input
              type="text"
              autoComplete="name"
              className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all duration-200 placeholder:text-muted-foreground"
              placeholder="Jean Dupont"
              {...register("full_name")}
            />
            {errors.full_name && (
              <p className="text-xs text-destructive mt-1">{errors.full_name.message}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 pr-10 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all duration-200 placeholder:text-muted-foreground"
                placeholder="8 caractères minimum"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive mt-1">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm password */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Confirmer le mot de passe
            </label>
            <input
              type="password"
              autoComplete="new-password"
              className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all duration-200 placeholder:text-muted-foreground"
              placeholder="Retapez votre mot de passe"
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="text-xs text-destructive mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Création...
              </>
            ) : (
              "Créer mon compte"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
