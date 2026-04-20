import { Construction, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface UnderConstructionProps {
  readonly title: string;
  readonly description?: string;
}

export function UnderConstruction({ title, description }: UnderConstructionProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 min-h-[60vh]">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
        <Construction size={32} />
      </div>
      <h1 className="font-[var(--font-sora)] font-bold text-2xl tracking-tight text-foreground mb-2 text-center">
        {title}
      </h1>
      <p className="text-muted-foreground text-[15px] mb-1 text-center max-w-md">
        {description || "Cette page est en cours de développement."}
      </p>
      <p className="text-muted-foreground/60 text-sm mb-8 text-center">
        Elle sera bientôt disponible. Revenez très vite !
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-primary text-primary-foreground rounded-xl shadow-sm hover:bg-[#15803D] transition-all duration-200 no-underline"
      >
        <ArrowLeft size={16} /> Retour au dashboard
      </Link>
    </div>
  );
}
