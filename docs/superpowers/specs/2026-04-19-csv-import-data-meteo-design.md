# Design : Adaptation de l'import CSV au format data-meteo.csv

**Date :** 2026-04-19
**Scope :** Backend Python (`csv_imports.py`) + Frontend TS (`cantineCsv.ts`, `database/page.tsx`)

## Contexte

La page `/database` permet d'importer un CSV pour pré-remplir la page `/predictions`. L'implémentation actuelle attend des colonnes inexistantes dans le dataset réel (`data-meteo.csv`) : `jour_semaine`, `menu_type`, `nb_inscrits`, etc. L'upload échoue côté backend, `saveLastCsvImport` n'est jamais appelé, et la prédiction automatique ne se déclenche pas. Ce document décrit les corrections à apporter pour que le flux complet fonctionne avec `data-meteo.csv`.

## Format du CSV cible (`data-meteo.csv`)

Colonnes (après normalisation par `_normalize_header`/`normalizeHeader`) :

| Colonne brute | Normalisée | Utilisation |
|---|---|---|
| `Date` | `date` | Date du service (YYYY-MM-DD) |
| `Secteur` | `secteur` | Groupe cantine (1, 2, 3) |
| `Commentaire semaine` | `commentaire_semaine` | Détection ferie/vacances |
| `Code_plat` | `code_plat` | Code du plat principal |
| `Plat` | `plat` | Intitulé texte du plat |
| `Code_entrée` | `code_entree` | Code de l'entrée |
| `Code_dessert` | `code_dessert` | Code du dessert |
| `Taux participation` | `taux_participation` | Taux réalisé (preview uniquement) |
| `Taux gaspillage` | `taux_gaspillage` | Non utilisé (absent du payload IA) |
| `Température` | `temperature` | Non stocké (auto-fetché Open-Meteo) |
| `Humidité` | `humidite` | Non stocké (auto-fetché Open-Meteo) |
| `Vitesse du vent moyen 10 mn` | `vitesse_du_vent_moyen_10_mn` | Non stocké (auto-fetché Open-Meteo) |

---

## Architecture

Trois fichiers modifiés, aucun créé :

```
backend/frontend/backend/app/routers/csv_imports.py   ← _pick_default_row + _build_ai_payload
frontend/src/lib/csv/cantineCsv.ts                    ← mealsFromRow + pickDefaultPredictionRow
frontend/src/app/(dashboard)/database/page.tsx         ← sampleRows build + colonnes preview
```

Le flux reste identique :
1. Utilisateur dépose le CSV sur `/database`
2. Parser client valide + construit un preview
3. Upload vers `POST /data/csv-imports` → backend parse + stocke en BD un payload `AiPredictionRequest`
4. Frontend lit la réponse, appelle `saveLastCsvImport` → localStorage
5. `/predictions` lit localStorage → pré-remplit secteur/menu → météo auto-fetchée → prédiction lancée

---

## Changements Backend (`csv_imports.py`)

### `_pick_default_row`

Ajouter `secteur` comme alias de `cantine_id` pour la sélection de la ligne prioritaire (secteur=1 = équivalent cantine_id=1 dans l'ancien format) :

```python
# Avant
cantine = _to_float(r.get("cantine_id") or r.get("cantineid"))

# Après
cantine = _to_float(r.get("cantine_id") or r.get("cantineid") or r.get("secteur"))
```

### `_build_ai_payload`

Réécriture complète. Remplace la validation stricte sur `jour_semaine`/`menu_type` par la lecture des colonnes de `data-meteo.csv`.

**Payload retourné** (compatible `AiPredictionRequest`) :

```python
def _build_ai_payload(row: dict[str, str]) -> dict[str, Any]:
    # Secteur (requis, défaut 1)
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

    # Champs optionnels
    for field in ("code_entree", "code_dessert", "plat", "date"):
        val = row.get(field)
        if val:
            payload[field] = val

    return payload
```

**Erreurs** : plus d'exception sur champs manquants (tous optionnels sauf `secteur` qui a un défaut). L'upload ne peut plus échouer à cause du payload manquant.

---

## Changements Frontend `cantineCsv.ts`

### `mealsFromRow`

Ajouter les colonnes de l'ancien CSV en tête de liste :

```ts
// Avant : cherche nb_repas_consommes, repas_consommes, nb_repas, repas, nombre_repas, nbrepas
// Après : ajouter en premier
"total_realise", "repas_realises",
```

Si `taux_participation` est trouvé à la place (taux 0.0–1.0), la fonction retourne la valeur numérique brute. Le preview l'affichera tel quel (ex: `0.93`).

### `pickDefaultPredictionRow`

Ajouter `secteur` comme clé de groupe en fallback de `cantine_id` :

```ts
// Avant
const cantineId = toNumber(r.cantine_id) ?? toNumber(r.cantineid);

// Après
const cantineId = toNumber(r.cantine_id) ?? toNumber(r.cantineid) ?? toNumber(r.secteur);
```

Cela permet de privilégier les lignes du secteur 1 (même logique que cantine_id=1).

### `toAiPredictionRequestFromRow`

Aucun changement fonctionnel — lit déjà `secteur`, `code_plat`, `code_entree`, `code_dessert`, `plat`, `commentaire_semaine`, `date`. Les champs météo (`temperature`, `humidite`, `vent`) sont toujours extraits mais ignorés par la page prédictions (qui utilise Open-Meteo à la place).

---

## Changements Frontend `database/page.tsx`

### Colonnes de la table preview

```
Avant : ["Date", "Repas", "Plat", "Gasp. kg"]
Après : ["Date", "Repas", "Plat", "Secteur"]
```

### Build de `sampleRows`

```ts
// Avant : gasp = wasteKgFromRow(r) → toujours null pour data-meteo.csv
// Après : secteur = r.secteur || "—"
const preview = rows.slice(0, 3).map((r, idx) => ({
  id: idx + 1,
  date: r.date || "—",
  nb: (() => {
    const n = mealsFromRow(r);
    if (n == null) {
      // Fallback : taux_participation affiché en %
      const taux = toNumber(r.taux_participation);
      return taux != null ? `${Math.round(taux * 100)} %` : "—";
    }
    return String(n);
  })(),
  plat: r.plat || r.menu_type || "—",
  secteur: r.secteur || "—",
}));
```

`toNumber` est déjà exporté de `cantineCsv.ts`. Si ce n'est pas le cas, l'inline comme `parseFloat(r.taux_participation)`.

### En-têtes de la table

```tsx
// Avant
{["Date", "Repas", "Plat", "Gasp. kg"].map(...)}

// Après
{["Date", "Repas", "Plat", "Secteur"].map(...)}
```

### Cellule dans `TableBody`

```tsx
// Avant : <TableCell>{row.gasp}</TableCell>
// Après : <TableCell>{row.secteur}</TableCell>
```

---

## Ce qui ne change pas

- Schéma `CsvImport` en base de données
- Endpoint `GET /data/csv-imports/latest`
- Endpoint `GET /data/csv-imports` (historique)
- Format `CantineCsvImport` dans localStorage
- Page `/predictions` (déjà adaptée à la session précédente)
- Module `weather.ts` et auto-fetch Open-Meteo
- Logique de drag-and-drop et d'upload dans `database/page.tsx`

---

## Gestion d'erreur

| Scénario | Comportement |
|---|---|
| CSV sans colonne `date` | `pickDefaultPredictionRow` retombe sur la première ligne |
| CSV sans colonne `secteur` | `_build_ai_payload` défaut à secteur=1 |
| CSV sans `code_plat` | payload avec `code_plat: "INCONNU"` |
| Backend indisponible | Upload échoue — `saveLastCsvImport` non appelé, message d'erreur existant affiché |
| Colonne `taux_participation` présente (pas de count) | Preview affiche "93 %" au lieu d'un entier |
