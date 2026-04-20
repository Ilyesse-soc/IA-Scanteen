import type { Menu, MenuCreateRequest, MenuListResponse, MenuUpdateRequest } from "@/types";

export async function listMenusApi(from: string, to: string): Promise<MenuListResponse> {
  const res = await fetch(`/api/menus?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
  if (!res.ok) throw new Error("Impossible de charger les menus.");
  return res.json();
}

export async function createMenuApi(data: MenuCreateRequest): Promise<Menu> {
  const res = await fetch("/api/menus", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (res.status === 409) throw new Error("Un menu existe déjà pour ce jour/secteur.");
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? "Erreur lors de la création du menu.");
  }
  return res.json();
}

export async function updateMenuApi(ulid: string, data: MenuUpdateRequest): Promise<Menu> {
  const res = await fetch(`/api/menus/${ulid}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new Error(body?.error?.message ?? "Erreur lors de la mise à jour.");
  }
  return res.json();
}

export async function deleteMenuApi(ulid: string): Promise<void> {
  const res = await fetch(`/api/menus/${ulid}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Erreur lors de la suppression.");
}

export async function recalculatePredictionApi(ulid: string): Promise<Menu> {
  const res = await fetch(`/api/menus/${ulid}/predict`, { method: "POST" });
  if (!res.ok) throw new Error("Erreur lors du recalcul de la prédiction.");
  return res.json();
}
