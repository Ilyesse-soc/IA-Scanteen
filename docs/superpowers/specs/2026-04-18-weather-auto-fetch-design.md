# Design : Météo automatique sur la page Prédictions

**Date :** 2026-04-18
**Scope :** Frontend uniquement — backend, modèle ML et CSV inchangés

## Contexte

La page `/predictions` demande actuellement à l'utilisateur de saisir manuellement température, humidité et vitesse du vent. Ces données sont disponibles gratuitement via l'API Open-Meteo. L'objectif est de les récupérer automatiquement selon la date sélectionnée, rendant le formulaire plus simple et les prédictions plus fiables.

---

## Architecture

```
frontend/
  src/
    lib/
      api/
        weather.ts          ← NOUVEAU : client Open-Meteo
    app/
      (dashboard)/
        predictions/
          page.tsx          ← MODIFIÉ : suppression inputs météo, ajout WeatherBadge
```

Aucun fichier backend modifié. Le `PredictionRequest` envoyé au backend reste identique — `temperature`, `humidite`, `vent` sont toujours inclus, juste pré-remplis automatiquement.

---

## Module `lib/api/weather.ts`

### Interface

```ts
export interface WeatherData {
  temperature: number;  // °C (temperature_2m_mean)
  humidite: number;     // % (relative_humidity_2m_mean)
  vent: number;         // km/h (wind_speed_10m_max)
}

export async function fetchWeatherForDate(
  dateIso: string,   // YYYY-MM-DD
  lat: number,
  lon: number
): Promise<WeatherData>
```

### Sélection d'API selon la date

| Condition | URL |
|---|---|
| Date ≤ aujourd'hui | `https://archive-api.open-meteo.com/v1/archive` |
| Date > aujourd'hui | `https://api.open-meteo.com/v1/forecast` |

Variables demandées dans les deux cas : `temperature_2m_mean,relative_humidity_2m_mean,wind_speed_10m_max`

### Paramètres de localisation

Lus depuis les variables d'environnement Next.js :
- `NEXT_PUBLIC_CANTEEN_LAT` (défaut : `45.7676`)
- `NEXT_PUBLIC_CANTEEN_LON` (défaut : `4.8344`)

Ces coordonnées correspondent à Lyon (France) comme défaut raisonnable.

---

## Modifications de `predictions/page.tsx`

### State ajouté

```ts
const [weatherState, setWeatherState] = useState<WeatherData>(WEATHER_DEFAULTS);
const [weatherLoading, setWeatherLoading] = useState(false);
const [weatherError, setWeatherError] = useState(false);
```

`WEATHER_DEFAULTS = { temperature: 12, humidite: 65, vent: 3 }` — valeurs de fallback identiques aux valeurs hardcodées actuelles.

### Hook de déclenchement

Un `useEffect` sur `selectedDayDate` (déjà calculé dans la page) appelle `fetchWeatherForDate`. Si l'appel réussit, `weatherState` est mis à jour. Si échec, `weatherError = true` et les valeurs de fallback sont conservées avec un toast d'avertissement.

### Suppression

Les 3 inputs manuels (`Température`, `Humidité`, `Vent`) sont retirés de la grille météo dans le `CardContent`.

`DEFAULT_PARAMS` ne contient plus `temperature`, `humidite`, `vent`. Ces champs sont séparés dans `weatherState` et fusionnés au moment de `buildPayload`.

### Ajout : `WeatherBadge`

Composant inline affiché à la place des inputs :

```
[ nuage ] Météo auto — 12°C · 65% · 3 km/h   [spinner si loading]
          ↑ warning badge si erreur API
```

En cas d'erreur : badge ambre + texte "Météo indisponible — valeurs par défaut utilisées".

### `buildPayload` mis à jour

```ts
const buildPayload = useCallback((date: Date): AiPredictionRequest => ({
  date: formatDateIso(date),
  ...params,              // secteur, code_plat, plat, is_ferie, is_vacances
  ...weatherState,        // temperature, humidite, vent (auto-fetché)
}), [params, weatherState]);
```

---

## Gestion d'erreur

| Scénario | Comportement |
|---|---|
| Open-Meteo répond 200 | `weatherState` mis à jour, badge vert |
| Open-Meteo timeout / erreur réseau | Fallback sur `WEATHER_DEFAULTS`, toast ambre, badge ambre |
| Date hors plage archive (< 1940) | Impossible en pratique — non géré |
| Date très future (> 16j) | Forecast API retourne ce qu'elle a, sinon fallback |

---

## Variables d'environnement à ajouter

Dans `frontend/.env.docker.example` :
```
NEXT_PUBLIC_CANTEEN_LAT=45.7676
NEXT_PUBLIC_CANTEEN_LON=4.8344
```

---

## Ce qui ne change pas

- Schéma `PredictionRequest` (TypeScript et Pydantic)
- Route proxy Next.js `/api/ai/predictions/route.ts`
- Backend FastAPI complet
- Modèle ML et pipeline feature engineering
- CSV source (`data-meteo.csv`)
- Tous les autres champs du formulaire (secteur, code_plat, plat, is_ferie, is_vacances)
