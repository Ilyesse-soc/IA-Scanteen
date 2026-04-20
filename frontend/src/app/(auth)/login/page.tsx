/**
 * app/(auth)/login/page.tsx — Login page with SmartCanteen charte graphique
 */

"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Leaf, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth/hooks";
import { extractApiError } from "@/lib/api/client";

const loginSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

type LoginForm = z.infer<typeof loginSchema>;

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    try {
      const loggedIn = await login(data.email, data.password);
      toast.success("Connexion réussie");
      if (loggedIn.must_change_password) {
        router.push("/settings/change-password");
        return;
      }
      router.push(redirect);
    } catch (err) {
      const apiErr = extractApiError(err);
      toast.error(apiErr.message);
    }
  };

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
            Bienvenue
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Connectez-vous à votre espace SmartCanteen
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Email
            </label>
            <input
              type="email"
              autoComplete="email"
              className="w-full px-4 py-2.5 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all duration-200 placeholder:text-muted-foreground"
              placeholder="ex: admin@company.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive mt-1">{errors.email.message}</p>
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
                autoComplete="current-password"
                className="w-full px-4 py-2.5 pr-10 text-sm bg-card border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all duration-200 placeholder:text-muted-foreground"
                placeholder="Votre mot de passe"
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

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Connexion...
              </>
            ) : (
              "Se connecter"
            )}
          </button>
        </form>
      </div>

      <p className="text-center text-xs text-muted-foreground mt-6">
        « On prévoit, on simplifie, vous savourez. »
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md flex justify-center py-12">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
