/**
 * components/members/DeleteConfirmation.tsx — Inline delete confirmation
 */

"use client";

import { AlertTriangle } from "lucide-react";

interface DeleteConfirmationProps {
  readonly name: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly loading?: boolean;
}

export function DeleteConfirmation({ name, onConfirm, onCancel, loading }: DeleteConfirmationProps) {
  return (
    <div className="flex items-center gap-2 animate-in fade-in duration-200">
      <AlertTriangle size={14} className="text-destructive shrink-0" />
      <span className="text-[13px] text-foreground">
        Révoquer <strong>{name}</strong> ?
      </span>
      <button
        type="button"
        onClick={onConfirm}
        disabled={loading}
        className="px-2.5 py-1 text-xs font-semibold bg-destructive text-white rounded-lg hover:bg-red-600 transition-colors duration-200 disabled:opacity-50"
      >
        {loading ? "..." : "Confirmer"}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="px-2.5 py-1 text-xs font-semibold bg-muted text-muted-foreground rounded-lg hover:bg-muted/80 transition-colors duration-200"
      >
        Annuler
      </button>
    </div>
  );
}
