/**
 * components/ui/user-avatar.tsx — Deterministic avatar with initials + color
 * (renommé depuis Avatar.tsx pour éviter le conflit de casse avec avatar.tsx / shadcn)
 */

"use client";

interface AvatarProps {
  name: string;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

const SIZES = {
  sm: "w-8 h-8 text-[11px]",
  md: "w-9 h-9 text-xs",
  lg: "w-11 h-11 text-sm",
};

export function UserAvatar({ name, color, size = "md", className = "" }: AvatarProps) {
  const bg = color || "#22C55E";

  return (
    <div
      className={`rounded-full flex items-center justify-center text-white font-bold shrink-0 ${SIZES[size]} ${className}`}
      style={{ backgroundColor: bg }}
    >
      {getInitials(name)}
    </div>
  );
}
