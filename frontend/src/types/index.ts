/**
 * types/index.ts — Shared TypeScript types for SmartCanteen access management
 */

export type Role = "admin" | "predictor" | "reader";
export type Permission = "read_data" | "upload_data" | "run_prediction" | "manage_users" | "settings";
export type UserStatus = "active" | "pending" | "suspended";
export type InvitationStatus = "pending" | "accepted" | "expired";

export interface User {
  ulid: string;
  email: string;
  full_name: string;
  role: Role;
  status: UserStatus;
  avatar_color: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
  /** Comptes créés sans SMTP : redirection vers changement de mot de passe obligatoire */
  must_change_password?: boolean;
}

export interface Invitation {
  ulid: string;
  email: string;
  role: Role;
  invited_by_name: string | null;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
  status: InvitationStatus;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface UserListResponse {
  items: User[];
  total: number;
  page: number;
  limit: number;
}

export interface InvitationListResponse {
  items: Invitation[];
  total: number;
}

/** Réponse POST /invitations quand le backend est en mode sans SMTP */
export interface InvitationCredentialsPayload {
  email: string;
  password: string;
  temporary: boolean;
}

export interface UserCreatedNoSmtpResponse {
  user: User;
  credentials: InvitationCredentialsPayload;
}

export interface ApiError {
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  error: ApiError;
}

// ─────────────────────────────────────────────────────────────────────────────
// IA / Prédictions (smartcanteen-ai-backend)
// ─────────────────────────────────────────────────────────────────────────────

export interface AiPredictionRequest {
  /** ISO date string YYYY-MM-DD (optionnel, défaut = aujourd'hui) */
  date?: string;
  /** Secteur de la cantine (1, 2 ou 3) */
  secteur: 1 | 2 | 3;
  /** Température extérieure en °C */
  temperature: number;
  /** Humidité relative en % */
  humidite: number;
  /** Vitesse du vent (km/h ou m/s selon la source) */
  vent: number;
  /** Code du plat principal (ex: VBF, VPF, PLC, AB) */
  code_plat: string;
  code_entree?: string;
  code_dessert?: string;
  /** Intitulé du plat (améliore la détection poisson/viande) */
  plat?: string;
  is_ferie: boolean;
  is_vacances: boolean;
}

export interface AiPredictionResponse {
  /** Taux de participation prédit entre 0 et 1 */
  taux_participation_predit: number;
  /** Taux de gaspillage prédit entre 0 et 1 */
  taux_gaspillage_predit: number;
  alertes: string[];
  message: string;
}

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: ["read_data", "upload_data", "run_prediction", "manage_users", "settings"],
  predictor: ["read_data", "run_prediction"],
  reader: ["read_data"],
};

export const ROLE_LABELS: Record<Role, { label: string; description: string; color: string }> = {
  admin: {
    label: "Admin",
    description: "Accès complet à toutes les fonctionnalités",
    color: "#7F77DD",
  },
  predictor: {
    label: "Prédicateur",
    description: "Peut lancer des prédictions, lecture seule sur les données",
    color: "#378ADD",
  },
  reader: {
    label: "Lecteur",
    description: "Consultation des données uniquement",
    color: "#888780",
  },
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  read_data: "Voir les données",
  upload_data: "Upload de données",
  run_prediction: "Lancer des prédictions",
  manage_users: "Gérer les membres",
  settings: "Paramètres",
};

// ─────────────────────────────────────────────────────────────────────────────
// Menus
// ─────────────────────────────────────────────────────────────────────────────

export interface Menu {
  ulid: string;
  date: string;          // YYYY-MM-DD
  secteur: 1 | 2 | 3;
  code_plat: string;
  nom_plat: string;
  entree: string | null;
  dessert: string | null;
  is_ferie: boolean;
  is_vacances: boolean;
  planned_servings: number | null;
  recipe_ulid?: string | null;
  predicted_participation: number | null;  // 0–1 rate
  predicted_waste: number | null;          // 0–1 rate
  predicted_at: string | null;
  predicted_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuListResponse {
  items: Menu[];
  total: number;
}

export interface MenuCreateRequest {
  date: string;
  secteur: 1 | 2 | 3;
  code_plat: string;
  nom_plat: string;
  entree?: string;
  dessert?: string;
  is_ferie: boolean;
  is_vacances: boolean;
  planned_servings?: number;
}

export interface MenuUpdateRequest {
  code_plat?: string;
  nom_plat?: string;
  entree?: string | null;
  dessert?: string | null;
  is_ferie?: boolean;
  is_vacances?: boolean;
  planned_servings?: number | null;
  recipe_ulid?: string | null;
}

export interface DashboardKpi {
  label: string;
  value: string;
  detail: string;
  trend: string | null;
  trend_direction: string | null;
}

export interface DashboardAlert {
  severity: string;
  title: string;
  message: string;
}

export interface DashboardSeriesPoint {
  date: string;
  label: string;
  predicted_participation_pct: number | null;
  predicted_waste_pct: number | null;
  menus_count: number;
}

export interface DashboardMenuItem {
  ulid: string;
  date: string;
  secteur: number;
  nom_plat: string;
  code_plat: string;
  entree: string | null;
  dessert: string | null;
  predicted_participation_pct: number | null;
  predicted_waste_pct: number | null;
  predicted_error: string | null;
  updated_at: string;
}

export interface DashboardImportItem {
  id: number;
  imported_at: string;
  file_name: string;
  row_count: number;
  selected_date: string | null;
  cantine_id: number | null;
}

export interface DashboardSummaryResponse {
  generated_at: string;
  today_iso: string;
  latest_import: DashboardImportItem | null;
  total_imports: number;
  total_active_users: number;
  today_menus_count: number;
  week_menus_count: number;
  prediction_ready_count: number;
  stock_critical_count: number;
  kpis: DashboardKpi[];
  alerts: DashboardAlert[];
  series: DashboardSeriesPoint[];
  critical_stocks: StockSummaryItem[];
  today_menus: DashboardMenuItem[];
  upcoming_menus: DashboardMenuItem[];
  recent_menu_updates: DashboardMenuItem[];
}

export interface StockSummaryItem {
  product: string;
  unit: string;
  required_quantity: number;
  reference_stock: number;
  remaining_quantity: number;
  warning_threshold: number;
  critical_threshold: number;
  status: string;
  source_menu_count: number;
  labels: string[];
}

export interface StocksSummaryResponse {
  generated_at: string;
  coverage_days: number;
  critical_count: number;
  warning_count: number;
  healthy_count: number;
  items: StockSummaryItem[];
}

export interface InventoryProduct {
  ulid: string;
  name: string;
  unit: string;
  current_stock: number;
  warning_threshold: number;
  critical_threshold: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryRecipeItem {
  product_ulid: string;
  product_name: string;
  unit: string;
  quantity_per_serving: number;
}

export interface InventoryRecipe {
  ulid: string;
  name: string;
  code_plat: string | null;
  items: InventoryRecipeItem[];
  created_at: string;
  updated_at: string;
}

export interface MenuStockPlan {
  menu_ulid: string;
  date: string;
  secteur: number;
  code_plat: string;
  nom_plat: string;
  entree: string | null;
  dessert: string | null;
  planned_servings: number | null;
  recipe_ulid: string | null;
  recipe_name: string | null;
  recipe_items_count: number;
  is_ready: boolean;
  issues: string[];
}
