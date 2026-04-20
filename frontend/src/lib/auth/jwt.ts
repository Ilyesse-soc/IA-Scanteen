/**
 * lib/auth/jwt.ts — Vérification JWT (HS256) pour le middleware Edge.
 * Fichier nouveau (aucune ligne modifiée par rapport à une version précédente).
 */

import { jwtVerify } from "jose";
import type { Role } from "@/types";

const ROLES: Role[] = ["admin", "predictor", "reader"];

function getSecretKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET ?? process.env.SECRET_KEY;
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

export type VerifiedAccessToken = {
  sub: string;
  role: Role;
};

export async function verifyToken(token: string): Promise<VerifiedAccessToken | null> {
  const key = getSecretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    const sub = payload.sub;
    const role = payload.role as Role;
    if (typeof sub !== "string" || !role || !ROLES.includes(role)) return null;
    return { sub, role };
  } catch {
    return null;
  }
}
