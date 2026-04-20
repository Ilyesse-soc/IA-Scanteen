"use client";

import { AlertTriangle, BellRing, CheckCircle2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";

type AlertLevel = "critical" | "warning" | "info" | "success";

type AlertToastProps = {
  level: AlertLevel;
  title: string;
  message: string;
  actionLabel?: string;
};

function levelStyle(level: AlertLevel) {
  if (level === "critical") {
    return {
      icon: ShieldAlert,
      iconWrap: "bg-rose-500/15 text-rose-700",
      panel: "border-rose-200 bg-rose-50 text-rose-950",
      badge: "bg-rose-500/10 text-rose-700 border-rose-200",
      label: "Alerte critique",
    };
  }
  if (level === "warning") {
    return {
      icon: AlertTriangle,
      iconWrap: "bg-amber-500/15 text-amber-700",
      panel: "border-amber-200 bg-amber-50 text-amber-950",
      badge: "bg-amber-500/10 text-amber-700 border-amber-200",
      label: "Attention",
    };
  }
  if (level === "success") {
    return {
      icon: CheckCircle2,
      iconWrap: "bg-emerald-500/15 text-emerald-700",
      panel: "border-emerald-200 bg-emerald-50 text-emerald-950",
      badge: "bg-emerald-500/10 text-emerald-700 border-emerald-200",
      label: "Confirmation",
    };
  }
  return {
    icon: BellRing,
    iconWrap: "bg-sky-500/15 text-sky-700",
    panel: "border-sky-200 bg-sky-50 text-sky-950",
    badge: "bg-sky-500/10 text-sky-700 border-sky-200",
    label: "Information",
  };
}

export function showAlertToast({
  level,
  title,
  message,
  actionLabel,
  id,
  duration = 9000,
}: AlertToastProps & { id?: string; duration?: number }) {
  const style = levelStyle(level);
  const Icon = style.icon;

  toast.custom(
    (toastItem) => (
      <div className={`relative w-[360px] rounded-2xl border shadow-2xl ${style.panel}`}>
        <button
          type="button"
          onClick={() => toast.dismiss(toastItem)}
          className="absolute right-3 top-3 rounded-full p-1 text-current/60 transition hover:bg-black/5 hover:text-current"
          aria-label="Fermer l'alerte"
        >
          <X className="size-4" />
        </button>
        <div className="flex gap-3 p-4">
          <div className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl ${style.iconWrap}`}>
            <Icon className="size-5" />
          </div>
          <div className="min-w-0 flex-1 pr-6">
            <div className={`mb-2 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${style.badge}`}>
              {style.label}
            </div>
            <p className="text-sm font-semibold leading-5">{title}</p>
            <p className="mt-1 text-sm leading-5 text-current/80">{message}</p>
            {actionLabel && (
              <p className="mt-3 rounded-xl bg-white/60 px-3 py-2 text-xs font-medium text-current/85">
                Action recommandee: {actionLabel}
              </p>
            )}
          </div>
        </div>
      </div>
    ),
    { id, duration },
  );
}
