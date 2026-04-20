"use client";

import { useEffect, useState } from "react";
import { Bell, HelpCircle } from "lucide-react";

interface TopbarProps {
  readonly title: string;
  readonly breadcrumb?: readonly { label: string; href: string }[];
  readonly showNotifDot?: boolean;
  readonly showHelpBtn?: boolean;
}

export function Topbar({ title, breadcrumb, showNotifDot = false, showHelpBtn = false }: TopbarProps) {
  const [clock, setClock] = useState("--:--");

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setClock(
        String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0")
      );
    };
    update();
    const id = setInterval(update, 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="bg-card border-b border-border px-8 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm">
      <div>
        {breadcrumb && (
          <p className="text-xs text-muted-foreground mb-1">
            {breadcrumb.map((b, i) => (
              <span key={b.href}>
                <a href={b.href} className="text-primary font-medium hover:underline">
                  {b.label}
                </a>
                {i < breadcrumb.length - 1 && " / "}
              </span>
            ))}
            {" / "}<span className="text-foreground">{title}</span>
          </p>
        )}
        <h1 className="font-[var(--font-sora)] text-xl font-bold tracking-tight text-foreground">{title}</h1>
      </div>
      <div className="flex items-center gap-2.5">
        <span className="font-[var(--font-sora)] font-semibold text-sm text-muted-foreground bg-muted px-3 py-1.5 rounded-lg">
          {clock}
        </span>
        <button
          type="button"
          className="relative w-9 h-9 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-all duration-200"
        >
          <Bell size={16} strokeWidth={2} />
          {showNotifDot && (
            <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive" />
            </span>
          )}
        </button>
        {showHelpBtn && (
          <button
            type="button"
            className="w-9 h-9 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-all duration-200"
          >
            <HelpCircle size={16} strokeWidth={2} />
          </button>
        )}
      </div>
    </header>
  );
}
