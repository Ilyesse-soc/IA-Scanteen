import { apiClient } from "@/lib/api/client";
import type { InventoryProduct, InventoryRecipe, MenuStockPlan } from "@/types";

export async function listInventoryProductsApi(): Promise<InventoryProduct[]> {
  const { data } = await apiClient.get<{ items: InventoryProduct[] }>("/inventory/products");
  return data.items;
}

export async function createInventoryProductApi(payload: {
  name: string;
  unit: string;
  current_stock: number;
  warning_threshold: number;
  critical_threshold: number;
}): Promise<InventoryProduct> {
  const { data } = await apiClient.post<InventoryProduct>("/inventory/products", payload);
  return data;
}

export async function updateInventoryProductApi(
  ulid: string,
  payload: Partial<{
    name: string;
    unit: string;
    current_stock: number;
    warning_threshold: number;
    critical_threshold: number;
    is_active: boolean;
  }>,
): Promise<InventoryProduct> {
  const { data } = await apiClient.patch<InventoryProduct>(`/inventory/products/${ulid}`, payload);
  return data;
}

export async function deleteInventoryProductApi(ulid: string): Promise<void> {
  await apiClient.delete(`/inventory/products/${ulid}`);
}

export async function listInventoryRecipesApi(): Promise<InventoryRecipe[]> {
  const { data } = await apiClient.get<{ items: InventoryRecipe[] }>("/inventory/recipes");
  return data.items;
}

export async function createInventoryRecipeApi(payload: {
  name: string;
  code_plat?: string | null;
  items?: Array<{ product_ulid: string; quantity_per_serving: number }>;
}): Promise<InventoryRecipe> {
  const { data } = await apiClient.post<InventoryRecipe>("/inventory/recipes", payload);
  return data;
}

export async function updateInventoryRecipeApi(
  recipeUlid: string,
  payload: Partial<{
    name: string;
    code_plat: string | null;
  }>,
): Promise<InventoryRecipe> {
  const { data } = await apiClient.patch<InventoryRecipe>(`/inventory/recipes/${recipeUlid}`, payload);
  return data;
}

export async function replaceInventoryRecipeItemsApi(
  recipeUlid: string,
  items: Array<{ product_ulid: string; quantity_per_serving: number }>,
): Promise<InventoryRecipe> {
  const { data } = await apiClient.put<InventoryRecipe>(`/inventory/recipes/${recipeUlid}/items`, { items });
  return data;
}

export async function deleteInventoryRecipeApi(recipeUlid: string): Promise<void> {
  await apiClient.delete(`/inventory/recipes/${recipeUlid}`);
}

export async function listMenuStockPlansApi(days = 7): Promise<MenuStockPlan[]> {
  const { data } = await apiClient.get<{ items: MenuStockPlan[] }>("/inventory/menus/plans", { params: { days } });
  return data.items;
}

export async function updateMenuStockPlanApi(
  menuUlid: string,
  payload: { planned_servings?: number | null; recipe_ulid?: string | null },
): Promise<MenuStockPlan> {
  const { data } = await apiClient.patch<MenuStockPlan>(`/inventory/menus/${menuUlid}/plan`, payload);
  return data;
}
