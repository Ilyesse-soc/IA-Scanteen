# CSV Import — Adaptation au format data-meteo.csv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faire fonctionner l'import CSV de la page `/database` avec le dataset `data-meteo.csv` (ancien format) de bout en bout : upload → BD → localStorage → prédiction automatique.

**Architecture:** Trois fichiers modifiés. Le backend Python corrige le parsing du payload AI. Le client TypeScript corrige la sélection de ligne et le preview. Aucun nouveau fichier créé, aucun schéma de base de données modifié.

**Tech Stack:** Python/FastAPI (backend CSV import), TypeScript/React (frontend cantineCsv.ts + database page). Pas de framework de test configuré — vérification manuelle.

---

### Task 1 : Backend — `_pick_default_row` supporte `secteur`

**Files:**
- Modify: `smartcantine-app/frontend/backend/app/routers/csv_imports.py:75`

Le CSV `data-meteo.csv` n'a pas de colonne `cantine_id`. Il a `Secteur` → normalisé en `secteur`. La fonction doit traiter `secteur` comme alias de `cantine_id` pour que les lignes secteur=1 soient priorisées.

- [ ] **Step 1 : Modifier la ligne 75 dans `_pick_default_row`**

Fichier : `/home/epita/keskia/smartcanteen-ai/smartcantine-app/frontend/backend/app/routers/csv_imports.py`

```python
# Avant (ligne 75)
cantine = _to_float(r.get("cantine_id") or r.get("cantineid"))

# Après
cantine = _to_float(r.get("cantine_id") or r.get("cantineid") or r.get("secteur"))
```

- [ ] **Step 2 : Commit**

```bash
git -C /home/epita/keskia/smartcanteen-ai add smartcantine-app/frontend/backend/app/routers/csv_imports.py
git -C /home/epita/keskia/smartcanteen-ai commit -m "fix: pick_default_row uses secteur as cantine_id alias for data-meteo.csv"
```

---

### Task 2 : Backend — `_build_ai_payload` réécriture pour data-meteo.csv

**Files:**
- Modify: `smartcantine-app/frontend/backend/app/routers/csv_imports.py:115-139`

La fonction actuelle exige `jour_semaine`, `menu_type`, `nb_inscrits`, etc. — absents de `data-meteo.csv`. Elle doit être remplacée par une version qui lit les colonnes réelles du dataset.

- [ ] **Step 1 : Remplacer `_build_ai_payload` entièrement**

Fichier : `/home/epita/keskia/smartcanteen-ai/smartcantine-app/frontend/backend/app/routers/csv_imports.py`

Remplacer les lignes 115–139 (la fonction `_build_ai_payload` complète) par :

```python
def _build_ai_payload(row: dict[str, str]) -> dict[str, Any]:
    # Secteur: 1, 2 ou 3 — défaut 1 si absent ou invalide
    secteur_raw = _to_float(row.get("secteur"))
    secteur = int(round(secteur_raw)) if secteur_raw is not None else 1
    if secteur not in (1, 2, 3):
        secteur = 1

    # Flags calendaires depuis commentaire_semaine
    commentaire = (row.get("commentaire_semaine") or "").upper()
    is_ferie = "FERIE" in commentaire
    is_vacances = "VACANCES" in commentaire

    payload: dict[str, Any] = {
        "secteur": secteur,
        "code_plat": row.get("code_plat") or "INCONNU",
        "is_ferie": is_ferie,
        "is_vacances": is_vacances,
    }

    # Champs optionnels — inclus uniquement si non vides
    for field in ("code_entree", "code_dessert", "plat", "date"):
        val = row.get(field)
        if val and val.strip():
            payload[field] = val.strip()

    return payload
```

- [ ] **Step 2 : Vérifier que les imports Python en tête de fichier couvrent `Any`**

`Any` est déjà importé via `from typing import Annotated, Any` (ligne ~8). Vérifier visuellement — pas de changement nécessaire.

- [ ] **Step 3 : Commit**

```bash
git -C /home/epita/keskia/smartcanteen-ai add smartcantine-app/frontend/backend/app/routers/csv_imports.py
git -C /home/epita/keskia/smartcanteen-ai commit -m "feat: rewrite _build_ai_payload to support data-meteo.csv columns"
```

---

### Task 3 : Frontend `cantineCsv.ts` — `mealsFromRow` supporte `total_realise`

**Files:**
- Modify: `smartcantine-app/frontend/src/lib/csv/cantineCsv.ts:157-160`

Le CSV `data-meteo.csv` n'a pas `nb_repas_consommes`. Il a `Taux participation` → normalisé en `taux_participation`. Ajouter les alias en tête de liste pour que le preview affiche quelque chose.

- [ ] **Step 1 : Mettre à jour `mealsFromRow`**

Fichier : `/home/epita/keskia/smartcanteen-ai/smartcantine-app/frontend/src/lib/csv/cantineCsv.ts`

```typescript
// Avant
export function mealsFromRow(row: ParsedRow): number | null {
  const raw = firstNonEmpty(row, [
    "nb_repas_consommes",
    "repas_consommes",
    "nb_repas",
    "repas",
    "nombre_repas",
    "nbrepas",
  ]);
  const n = toNumber(raw);
  return n == null ? null : Math.max(0, Math.round(n));
}

// Après
export function mealsFromRow(row: ParsedRow): number | null {
  const raw = firstNonEmpty(row, [
    "total_realise",
    "repas_realises",
    "nb_repas_consommes",
    "repas_consommes",
    "nb_repas",
    "repas",
    "nombre_repas",
    "nbrepas",
  ]);
  const n = toNumber(raw);
  return n == null ? null : Math.max(0, Math.round(n));
}
```

- [ ] **Step 2 : Commit**

```bash
git -C /home/epita/keskia/smartcanteen-ai add smartcantine-app/frontend/src/lib/csv/cantineCsv.ts
git -C /home/epita/keskia/smartcanteen-ai commit -m "fix: mealsFromRow adds total_realise alias for data-meteo.csv"
```

---

### Task 4 : Frontend `cantineCsv.ts` — `pickDefaultPredictionRow` supporte `secteur`

**Files:**
- Modify: `smartcantine-app/frontend/src/lib/csv/cantineCsv.ts:239`

Même logique que Task 1 côté backend : utiliser `secteur` comme alias de `cantine_id`.

- [ ] **Step 1 : Mettre à jour la ligne de lecture `cantineId` dans `pickDefaultPredictionRow`**

Fichier : `/home/epita/keskia/smartcanteen-ai/smartcantine-app/frontend/src/lib/csv/cantineCsv.ts`

```typescript
// Avant (dans le .map() de pickDefaultPredictionRow)
const cantineId = toNumber(r.cantine_id) ?? toNumber(r.cantineid);

// Après
const cantineId = toNumber(r.cantine_id) ?? toNumber(r.cantineid) ?? toNumber(r.secteur);
```

Même modification à appliquer dans le fallback ligne ~263 :
```typescript
// Avant
const cantineId = toNumber(rows[0].cantine_id) ?? toNumber(rows[0].cantineid);

// Après
const cantineId = toNumber(rows[0].cantine_id) ?? toNumber(rows[0].cantineid) ?? toNumber(rows[0].secteur);
```

- [ ] **Step 2 : Commit**

```bash
git -C /home/epita/keskia/smartcanteen-ai add smartcantine-app/frontend/src/lib/csv/cantineCsv.ts
git -C /home/epita/keskia/smartcanteen-ai commit -m "fix: pickDefaultPredictionRow uses secteur as cantine_id alias"
```

---

### Task 5 : Frontend `database/page.tsx` — preview adapté à data-meteo.csv

**Files:**
- Modify: `smartcantine-app/frontend/src/app/(dashboard)/database/page.tsx:60,112-125,394,404`

Le preview affiche "Date / Repas / Plat / Gasp. kg". Pour `data-meteo.csv`, le gaspillage en kg est absent. Remplacer par "Secteur". Adapter le build de `sampleRows` pour afficher le taux de participation en % si le count est absent.

- [ ] **Step 1 : Mettre à jour le type de `sampleRows`**

Trouver la ligne ~60 :
```typescript
// Avant
const [sampleRows, setSampleRows] = useState<Array<{ id: number; date: string; nb: string; plat: string; gasp: string }>>([]);

// Après
const [sampleRows, setSampleRows] = useState<Array<{ id: number; date: string; nb: string; plat: string; secteur: string }>>([]);
```

- [ ] **Step 2 : Mettre à jour le build de `sampleRows` dans `handleFile`**

Trouver le bloc `const preview = rows.slice(0, 3).map(...)` (lignes ~112–124) et remplacer :

```typescript
// Avant
const preview = rows.slice(0, 3).map((r, idx) => ({
  id: idx + 1,
  date: r.date || "—",
  nb: (() => {
    const n = mealsFromRow(r);
    return n == null ? "—" : String(n);
  })(),
  plat: r.menu_type || "—",
  gasp: (() => {
    const kg = wasteKgFromRow(r);
    return kg == null ? "—" : kg.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  })(),
}));

// Après
const preview = rows.slice(0, 3).map((r, idx) => ({
  id: idx + 1,
  date: r.date || "—",
  nb: (() => {
    const n = mealsFromRow(r);
    if (n != null) return String(n);
    const taux = parseFloat(r.taux_participation ?? "");
    return Number.isFinite(taux) ? `${Math.round(taux * 100)} %` : "—";
  })(),
  plat: r.plat || r.menu_type || "—",
  secteur: r.secteur || "—",
}));
```

- [ ] **Step 3 : Retirer l'import inutilisé de `wasteKgFromRow`**

En haut du fichier, trouver la ligne d'import :
```typescript
// Avant
import {
  parseCantineRows,
  pickDefaultPredictionRow,
  toAiPredictionRequestFromRow,
  mealsFromRow,
  wasteKgFromRow,
  saveLastCsvImport,
} from "@/lib/csv/cantineCsv";

// Après
import {
  parseCantineRows,
  pickDefaultPredictionRow,
  toAiPredictionRequestFromRow,
  mealsFromRow,
  saveLastCsvImport,
} from "@/lib/csv/cantineCsv";
```

- [ ] **Step 4 : Mettre à jour les en-têtes de la table preview**

Trouver la ligne ~394 :
```tsx
// Avant
{["Date", "Repas", "Plat", "Gasp. kg"].map((h) => (

// Après
{["Date", "Repas", "Plat", "Secteur"].map((h) => (
```

- [ ] **Step 5 : Mettre à jour la cellule dans `TableBody`**

Trouver la ligne ~404–406 dans le `TableBody` des `sampleRows` :
```tsx
// Avant
<TableCell className="text-sm">{row.gasp}</TableCell>

// Après
<TableCell className="text-sm">{row.secteur}</TableCell>
```

- [ ] **Step 6 : Vérifier TypeScript**

```bash
cd /home/epita/keskia/smartcanteen-ai/smartcantine-app/frontend && npx tsc --noEmit 2>&1 | head -30
```

Attendu : aucune erreur. Si erreur sur `wasteKgFromRow` encore référencé quelque part, le retirer.

- [ ] **Step 7 : Commit**

```bash
git -C /home/epita/keskia/smartcanteen-ai add smartcantine-app/frontend/src/app/(dashboard)/database/page.tsx
git -C /home/epita/keskia/smartcanteen-ai commit -m "feat: adapt database page preview for data-meteo.csv (secteur + taux participation)"
```

---

### Task 6 : Vérification manuelle end-to-end

- [ ] **Step 1 : Démarrer les services**

```bash
cd /home/epita/keskia/smartcanteen-ai/smartcantine-app && docker compose up -d
# ou en dev local :
cd smartcantine-app/frontend && npm run dev
```

- [ ] **Step 2 : Importer `data-meteo.csv` sur `/database`**

1. Aller sur `/database`
2. Glisser le fichier `/home/epita/keskia/smartcanteen-ai/smartcantine-app/backend/data/raw/data-meteo.csv`
3. **Attendu dans le preview :**
   - Date : une date YYYY-MM-DD visible (ex: `2016-03-21`)
   - Repas : un entier (count réel) OU un pourcentage (ex: `93 %`)
   - Plat : texte du plat (ex: `Rôti de porc au jus`)
   - Secteur : `1`, `2` ou `3`
4. Cliquer **Lancer l'import**
5. **Attendu :** bandeau vert "Import réussi"

- [ ] **Step 3 : Vérifier la prédiction automatique sur `/predictions`**

1. Aller sur `/predictions`
2. **Attendu :**
   - Champ Secteur pré-rempli (ex: 1)
   - Champ "Code plat" pré-rempli (ex: VBF ou VPF)
   - `WeatherBadge` qui charge la météo automatiquement
   - Prédiction se lance automatiquement
3. Vérifier dans DevTools → Network le payload envoyé au backend IA : doit contenir `secteur`, `code_plat`, `temperature`, `humidite`, `vent` (ces derniers venant d'Open-Meteo)

- [ ] **Step 4 : Tester le fallback sans `commentaire_semaine`**

La plupart des lignes de `data-meteo.csv` ont `Commentaire semaine` vide — `is_ferie` et `is_vacances` doivent être `false`. Vérifier dans le payload réseau.
