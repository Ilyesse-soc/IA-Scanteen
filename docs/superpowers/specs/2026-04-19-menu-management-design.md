# Design : Gestion de menus

**Date :** 2026-04-19
**Scope :** Frontend (Next.js + MariaDB). Aucun changement backend FastAPI.

## Contexte

La page `/menu` actuelle est un mockup statique (velouté, saumon, fondant hardcodés). Aucune table de menus n'existe en DB. L'objectif est de remplacer `/menu` par une vraie gestion CRUD, avec prédiction automatique du nombre de couverts à l'enregistrement — ce qui fait le lien naturel entre la planification de service et le modèle ML déjà en place.

---

## Architecture

```
frontend/
  sql/
    002_menus_schema.sql              ← NOUVEAU : table menus
  src/
    app/
      (dashboard)/
        menu/
          page.tsx                    ← REMPLACÉ : vue semaine + CRUD
      api/
        menus/
          route.ts                    ← NOUVEAU : GET (list), POST (create)
          [id]/
            route.ts                  ← NOUVEAU : GET, PATCH, DELETE
            predict/
              route.ts                ← NOUVEAU : POST (recalculer)
    lib/
      api/
        menus.ts                      ← NOUVEAU : client TypeScript
      db/
        menus.ts                      ← NOUVEAU : queries MariaDB
```

**Flux d'auto-prédiction :**
1. User crée un menu via `POST /api/menus` → INSERT en DB
2. Route API server-side : fetch météo (Open-Meteo) + appel au proxy `/api/ai/predictions`
3. UPDATE du menu avec `predicted_covers` et `predicted_at`
4. Retour du menu enrichi au client

Si la prédiction échoue, le menu est quand même sauvegardé (`predicted_covers = NULL`, `predicted_error` renseigné), un bouton « Recalculer » apparaît.

---

## Schéma DB

**Fichier : `frontend/sql/002_menus_schema.sql`**

```sql
CREATE TABLE IF NOT EXISTS `menus` (
  `id`                BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  `ulid`              CHAR(26)         NOT NULL,
  `date`              DATE             NOT NULL,
  `secteur`           TINYINT UNSIGNED NOT NULL,
  `code_plat`         INT UNSIGNED     NOT NULL,
  `nom_plat`          VARCHAR(255)     NOT NULL,
  `entree`            VARCHAR(255)     NULL,
  `dessert`           VARCHAR(255)     NULL,
  `is_ferie`          TINYINT(1)       NOT NULL DEFAULT 0,
  `is_vacances`       TINYINT(1)       NOT NULL DEFAULT 0,

  `predicted_covers`  INT UNSIGNED     NULL,
  `predicted_at`      DATETIME         NULL,
  `predicted_error`   VARCHAR(255)     NULL,

  `created_by`        BIGINT UNSIGNED  NOT NULL,
  `created_at`        DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_menus_ulid` (`ulid`),
  UNIQUE KEY `uq_menus_date_secteur` (`date`, `secteur`),
  KEY `idx_menus_date` (`date`),

  CONSTRAINT `chk_menus_secteur` CHECK (`secteur` BETWEEN 1 AND 3),

  CONSTRAINT `fk_menus_created_by`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Décisions clés :**
- `UNIQUE (date, secteur)` : un seul menu par (jour, secteur). Jusqu'à 3 menus par jour.
- `ulid` comme identifiant public (pattern des tables `users`, `invitations`).
- Pas de soft delete — simplicité.
- `nom_plat` est le seul champ texte utilisé par le modèle ML. `entree` et `dessert` sont purement informatifs.
- `predicted_error` stocke un message court ("AI 503", "timeout", etc.) pour l'afficher dans le badge UI.

---

## API Next.js

### Couche DB — `src/lib/db/menus.ts`

```ts
export interface MenuRow {
  id: number;
  ulid: string;
  date: string;          // YYYY-MM-DD
  secteur: 1 | 2 | 3;
  code_plat: number;
  nom_plat: string;
  entree: string | null;
  dessert: string | null;
  is_ferie: boolean;
  is_vacances: boolean;
  predicted_covers: number | null;
  predicted_at: string | null;
  predicted_error: string | null;
  created_at: string;
  updated_at: string;
}

export async function listMenusBetween(from: string, to: string): Promise<MenuRow[]>;
export async function getMenuByUlid(ulid: string): Promise<MenuRow | null>;
export async function createMenu(input: CreateMenuInput, userId: number): Promise<MenuRow>;
export async function updateMenu(ulid: string, patch: UpdateMenuInput): Promise<MenuRow | null>;
export async function deleteMenu(ulid: string): Promise<boolean>;
export async function setPrediction(ulid: string, covers: number | null, error: string | null): Promise<void>;
```

### Routes Next.js

| Méthode | Route | Rôles | Description |
|---|---|---|---|
| `GET` | `/api/menus?from=YYYY-MM-DD&to=YYYY-MM-DD` | tous auth | Liste pour plage de dates |
| `POST` | `/api/menus` | admin, predictor | Crée + auto-prédit |
| `GET` | `/api/menus/[ulid]` | tous auth | Lit un menu |
| `PATCH` | `/api/menus/[ulid]` | admin, predictor | Met à jour (ré-prédit si champs IA changent) |
| `DELETE` | `/api/menus/[ulid]` | admin, predictor | Supprime |
| `POST` | `/api/menus/[ulid]/predict` | admin, predictor | Relance la prédiction |

Le rôle utilisateur est extrait du JWT via le helper auth existant. Les rôles non autorisés reçoivent `403 Forbidden`.

### Helper d'auto-prédiction (utilisé par `POST` et `PATCH`)

```ts
async function runPrediction(menu: MenuRow): Promise<{covers: number | null, error: string | null}> {
  try {
    const weather = await fetchWeatherForDate(menu.date, CANTEEN_LAT, CANTEEN_LON);
    const res = await fetch(`${origin}/api/ai/predictions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: menu.date,
        secteur: menu.secteur,
        code_plat: menu.code_plat,
        plat: menu.nom_plat,
        is_ferie: menu.is_ferie,
        is_vacances: menu.is_vacances,
        ...weather,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { covers: null, error: `AI ${res.status}` };
    const data = await res.json();
    return { covers: Math.round(data.predicted_covers), error: null };
  } catch (err) {
    return { covers: null, error: err instanceof Error ? err.message : "unknown" };
  }
}
```

**Note d'implémentation :** `fetchWeatherForDate` est actuellement côté client dans `src/lib/api/weather.ts`. Le module n'utilise que `fetch` standard — il peut être appelé depuis une route server-side sans modification. À confirmer au moment de l'implémentation.

---

## UI — page `/menu`

Remplacement complet de `src/app/(dashboard)/menu/page.tsx`.

### Structure visuelle

```
┌────────────────────────────────────────────────────────┐
│ Menus de la cantine          [+ Nouveau menu]          │
│                                                         │
│ ← Semaine du 20 au 24 avril 2026 →   [Aujourd'hui]    │
├────────────────────────────────────────────────────────┤
│                                                         │
│  Lundi 20 avril                                         │
│  ┌──────────┬──────────┬──────────┐                    │
│  │ Secteur 1│ Secteur 2│ Secteur 3│                    │
│  │ Saumon   │ Poulet   │  [+]     │                    │
│  │ grillé   │ curry    │          │                    │
│  │ 342 cv.  │ 180 cv.  │          │                    │
│  └──────────┴──────────┴──────────┘                    │
│                                                         │
│  Mardi 21 avril                                         │
│  ...                                                    │
└────────────────────────────────────────────────────────┘
```

### Composants

- **`WeekPicker`** : bandeau avec boutons ←/→ et label « Semaine du X au Y ». Bouton « Aujourd'hui » = reset.
- **`MenuGrid`** : grille 5 jours × 3 secteurs. Case vide = `[+]` cliquable (ouvre la modale).
- **`MenuCard`** : carte pour un menu existant. Nom du plat, entrée/dessert optionnels, badge `predicted_covers`, icônes ✎ (éditer) et 🗑 (supprimer). Badge ambre + bouton « Recalculer » si `predicted_error`.
- **`MenuFormDialog`** : modale de création/édition. Champs : date, secteur, code_plat, nom_plat, entrée, dessert, is_ferie, is_vacances. Spinner « Prédiction en cours » pendant l'auto-prédiction.

### Flux UX

1. **Arrivée** : charge la semaine courante via `GET /api/menus?from=...&to=...`
2. **Création** : clic `[+]` → modale avec date/secteur préremplis → submit → `POST /api/menus` → carte apparaît avec `predicted_covers`
3. **Édition** : clic ✎ → modale avec champs remplis → submit → `PATCH`
4. **Suppression** : clic 🗑 → confirmation → `DELETE`
5. **Recalcul** : bouton « Recalculer » si `predicted_error` → `POST /api/menus/[ulid]/predict`

### États visuels

| État | Rendu |
|---|---|
| Chargement initial | Skeleton sur la grille |
| Menu sans prédiction (en cours) | Carte grisée + spinner |
| Menu avec prédiction OK | Badge vert `342 couverts` |
| Menu avec erreur prédiction | Badge ambre + bouton « Recalculer » |
| Semaine vide | Message « Aucun menu cette semaine — commencez par cliquer sur [+] » |

### Permissions UI

- `reader` : boutons `[+]`, ✎, 🗑 cachés. Lecture seule.
- `predictor` / `admin` : tout visible.

### Dépendances

Composants shadcn/ui déjà présents (`Button`, `Card`, `Dialog`, `Input`, `Switch`, `Badge`, `Alert`). Aucune nouvelle dépendance npm.

---

## Gestion d'erreur

| Scénario | Comportement |
|---|---|
| Création avec `(date, secteur)` déjà existant | `409 Conflict` — toast « Un menu existe déjà » |
| Prédiction échoue (IA down, timeout) | Menu sauvegardé, `predicted_error` stocké, badge ambre + « Recalculer » |
| Météo Open-Meteo indisponible | Fallback sur `WEATHER_DEFAULTS` (identique à `/predictions`) |
| User non authentifié | `401` via middleware auth existant |
| User `reader` tente une écriture | `403 Forbidden` + toast côté UI |
| Date invalide ou secteur hors [1-3] | `400 Bad Request` via validation zod |

---

## Tests

**Routes API (Vitest ou équivalent si déjà en place) :**
- `GET /api/menus` retourne la liste pour la plage de dates
- `POST /api/menus` crée un menu + appelle la prédiction (IA mockée)
- `POST /api/menus` retourne 409 si doublon `(date, secteur)`
- `POST /api/menus` en tant que `reader` retourne 403
- `PATCH /api/menus/[ulid]` ré-exécute la prédiction si `code_plat` ou `nom_plat` change
- `DELETE /api/menus/[ulid]` supprime la ligne

**Couche DB :**
- `createMenu` respecte la contrainte unique
- `listMenusBetween` filtre correctement par plage

**UI :** vérification manuelle (pas de suite E2E configurée à ce jour).

---

## Variables d'environnement

Aucune nouvelle. Les existantes suffisent :
- `DB_*` (MariaDB)
- `AI_API_URL` (proxy IA)
- `NEXT_PUBLIC_CANTEEN_LAT` / `NEXT_PUBLIC_CANTEEN_LON` (déjà présentes depuis la feature météo)

---

## Migration

Le fichier `sql/002_menus_schema.sql` est appliqué manuellement (ou via le même mécanisme que `001_init_schema.sql` si un runner existe). À confirmer au moment de l'implémentation.

---

## Ce qui ne change pas

- Backend FastAPI (zéro modification)
- Modèle ML, CSV, pipeline feature engineering
- Schéma `users`, auth, JWT
- Page `/predictions` (reste utilisable en autonome)

---

## Hors-scope (pour plus tard)

- Duplication de menu (« copier la semaine précédente »)
- Export PDF/Excel d'une semaine
- Historique des modifications (audit trail dédié aux menus)
- Prédiction en batch pour toute la semaine en un clic
- Allergènes / ingrédients détaillés
