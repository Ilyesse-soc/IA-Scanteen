# Weather Auto-Fetch — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the three manual weather inputs (temperature, humidity, wind) from the prediction form and replace them with an auto-fetch from Open-Meteo based on the selected date.

**Architecture:** A new `lib/api/weather.ts` module handles Open-Meteo calls (archive API for past dates, forecast API for future). The predictions page gains a `weatherData` state separate from `params`, a `useEffect` that triggers on date change, and a read-only `WeatherBadge` component in place of the three inputs. The backend and `AiPredictionRequest` type are untouched.

**Tech Stack:** Next.js 15 App Router, React hooks, Open-Meteo REST API (no SDK), lucide-react, sonner toast.

> **Note:** The frontend has no test framework configured (`package.json` has no jest/vitest). TDD steps are replaced with manual verification in the browser.

---

### Task 1: Add environment variables for canteen location

**Files:**
- Modify: `smartcantine-app/frontend/.env.docker.example`

- [ ] **Step 1: Add the two env vars to `.env.docker.example`**

Append after the `AI_API_URL` line:

```
# ── Open-Meteo weather (canteen location) ─────────────────
NEXT_PUBLIC_CANTEEN_LAT=45.7676
NEXT_PUBLIC_CANTEEN_LON=4.8344
```

- [ ] **Step 2: Commit**

```bash
git add smartcantine-app/frontend/.env.docker.example
git commit -m "chore: add canteen lat/lon env vars for Open-Meteo weather fetch"
```

---

### Task 2: Create the Open-Meteo weather module

**Files:**
- Create: `smartcantine-app/frontend/src/lib/api/weather.ts`

- [ ] **Step 1: Create `src/lib/api/weather.ts` with the full implementation**

```typescript
const CANTEEN_LAT = parseFloat(process.env.NEXT_PUBLIC_CANTEEN_LAT ?? "45.7676");
const CANTEEN_LON = parseFloat(process.env.NEXT_PUBLIC_CANTEEN_LON ?? "4.8344");

export interface WeatherData {
  temperature: number;
  humidite: number;
  vent: number;
}

export const WEATHER_DEFAULTS: WeatherData = {
  temperature: 12,
  humidite: 65,
  vent: 3,
};

export async function fetchWeatherForDate(
  dateIso: string,
  lat: number = CANTEEN_LAT,
  lon: number = CANTEEN_LON,
): Promise<WeatherData> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateIso}T00:00:00`);

  const baseUrl =
    target <= today
      ? "https://archive-api.open-meteo.com/v1/archive"
      : "https://api.open-meteo.com/v1/forecast";

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    start_date: dateIso,
    end_date: dateIso,
    daily: "temperature_2m_mean,relative_humidity_2m_mean,wind_speed_10m_max",
    timezone: "Europe/Paris",
  });

  const res = await fetch(`${baseUrl}?${params}`, {
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);

  const data = (await res.json()) as {
    daily: {
      temperature_2m_mean: (number | null)[];
      relative_humidity_2m_mean: (number | null)[];
      wind_speed_10m_max: (number | null)[];
    };
  };

  return {
    temperature: data.daily.temperature_2m_mean[0] ?? WEATHER_DEFAULTS.temperature,
    humidite: data.daily.relative_humidity_2m_mean[0] ?? WEATHER_DEFAULTS.humidite,
    vent: data.daily.wind_speed_10m_max[0] ?? WEATHER_DEFAULTS.vent,
  };
}
```

- [ ] **Step 2: Manual smoke-test in the browser console**

Open the app in dev mode (`npm run dev` inside `smartcantine-app/frontend`). Open DevTools → Console and run:

```js
const { fetchWeatherForDate } = await import('/src/lib/api/weather.ts');
await fetchWeatherForDate('2025-01-06');
// Expected: { temperature: 8.8, humidite: 80, vent: 39.4 }
// (matches the first row of menus_et_effectifs_2025.csv)
```

- [ ] **Step 3: Commit**

```bash
git add smartcantine-app/frontend/src/lib/api/weather.ts
git commit -m "feat: add Open-Meteo weather fetch module (archive + forecast)"
```

---

### Task 3: Update the predictions page — state + effect

**Files:**
- Modify: `smartcantine-app/frontend/src/app/(dashboard)/predictions/page.tsx`

- [ ] **Step 1: Add `WeatherData` import and update `DEFAULT_PARAMS`**

At the top of the file, add the weather import alongside the existing api import:

```typescript
import { fetchWeatherForDate, WEATHER_DEFAULTS, type WeatherData } from "@/lib/api/weather";
```

Replace the existing `DEFAULT_PARAMS` constant:

```typescript
// Before
const DEFAULT_PARAMS: Omit<AiPredictionRequest, "date"> = {
  secteur: 1,
  temperature: 12,
  humidite: 65,
  vent: 3,
  code_plat: "VBF",
  is_ferie: false,
  is_vacances: false,
};

// After
const DEFAULT_PARAMS: Omit<AiPredictionRequest, "date" | "temperature" | "humidite" | "vent"> = {
  secteur: 1,
  code_plat: "VBF",
  is_ferie: false,
  is_vacances: false,
};
```

- [ ] **Step 2: Add `Cloud` to lucide-react imports**

```typescript
// Before
import {
  Sparkles, CalendarRange, BarChart3, Loader2, CheckCircle, LayoutDashboard,
} from "lucide-react";

// After
import {
  Sparkles, CalendarRange, BarChart3, Loader2, CheckCircle, LayoutDashboard, Cloud,
} from "lucide-react";
```

- [ ] **Step 3: Update the `params` state type and add weather state**

Find the block starting with `const [params, setParams]` and update it, then add the three weather states right below:

```typescript
// Before
const [params, setParams] = useState<Omit<AiPredictionRequest, "date">>(DEFAULT_PARAMS);

// After
const [params, setParams] = useState<Omit<AiPredictionRequest, "date" | "temperature" | "humidite" | "vent">>(DEFAULT_PARAMS);
const [weatherData, setWeatherData] = useState<WeatherData>(WEATHER_DEFAULTS);
const [weatherLoading, setWeatherLoading] = useState(false);
const [weatherError, setWeatherError] = useState(false);
```

- [ ] **Step 4: Add the weather fetch `useEffect` (after the existing `useEffect` blocks)**

Add this block after the `useEffect` that handles CSV import auto-run (the last `useEffect` in the component):

```typescript
useEffect(() => {
  const dateIso = formatDateIso(selectedDayDate);
  setWeatherLoading(true);
  setWeatherError(false);
  fetchWeatherForDate(dateIso)
    .then((data) => setWeatherData(data))
    .catch(() => {
      setWeatherError(true);
      toast.warning("Météo indisponible — valeurs par défaut utilisées.");
    })
    .finally(() => setWeatherLoading(false));
}, [selectedDayDate]);
```

- [ ] **Step 5: Update `buildPayload` to merge weatherData**

```typescript
// Before
const buildPayload = useCallback((date: Date): AiPredictionRequest => ({
  date: formatDateIso(date),
  ...params,
}), [params]);

// After
const buildPayload = useCallback((date: Date): AiPredictionRequest => ({
  date: formatDateIso(date),
  ...params,
  ...weatherData,
}), [params, weatherData]);
```

- [ ] **Step 6: Fix the CSV import sync effect — remove weather fields**

Find the `useEffect` that calls `setParams` when `importInfo?.payload` changes and remove the three weather lines:

```typescript
// Before
setParams({
  secteur: p.secteur ?? 1,
  temperature: p.temperature ?? 12,
  humidite: p.humidite ?? 65,
  vent: p.vent ?? 3,
  code_plat: p.code_plat ?? "VBF",
  code_entree: p.code_entree,
  code_dessert: p.code_dessert,
  plat: p.plat,
  is_ferie: p.is_ferie ?? false,
  is_vacances: p.is_vacances ?? false,
});

// After
setParams({
  secteur: p.secteur ?? 1,
  code_plat: p.code_plat ?? "VBF",
  code_entree: p.code_entree,
  code_dessert: p.code_dessert,
  plat: p.plat,
  is_ferie: p.is_ferie ?? false,
  is_vacances: p.is_vacances ?? false,
});
```

---

### Task 4: Update the predictions page — UI (replace inputs with WeatherBadge)

**Files:**
- Modify: `smartcantine-app/frontend/src/app/(dashboard)/predictions/page.tsx`

- [ ] **Step 1: Add the `WeatherBadge` component**

Add this function before the `DEFAULT_PARAMS` constant (alongside `PredBar`, `StatCard`, etc.):

```typescript
function WeatherBadge({
  data,
  loading,
  error,
}: {
  data: WeatherData;
  loading: boolean;
  error: boolean;
}) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        <Loader2 size={14} className="animate-spin" />
        Récupération de la météo…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-300">
        Météo indisponible — valeurs par défaut utilisées ({data.temperature}°C · {data.humidite}% · {data.vent} km/h)
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      <Cloud size={14} />
      <span>
        Météo auto —{" "}
        <strong className="text-foreground">{data.temperature}°C</strong>
        {" · "}
        <strong className="text-foreground">{data.humidite}%</strong> humidité
        {" · "}
        <strong className="text-foreground">{data.vent} km/h</strong> vent
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Replace the three weather inputs with `WeatherBadge` in the form**

Find the JSX block with the comment `{/* Météo */}` and replace the entire block:

```tsx
{/* Before — three numeric inputs */}
{/* Météo */}
<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
  {[
    { label: "Température (°C)", key: "temperature", min: -10, max: 45, step: 0.5 },
    { label: "Humidité (%)", key: "humidite", min: 0, max: 100, step: 1 },
    { label: "Vent (km/h)", key: "vent", min: 0, max: 100, step: 0.5 },
  ].map(({ label, key, min, max, step }) => (
    <div key={key} className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={params[key as keyof typeof params] as number}
        onChange={(e) => setParams((p) => ({ ...p, [key]: parseFloat(e.target.value) || 0 }))}
        className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      />
    </div>
  ))}
</div>
```

```tsx
{/* After — auto-fetched weather badge */}
{/* Météo */}
<div className="space-y-1.5">
  <label className="text-sm font-medium">Météo</label>
  <WeatherBadge data={weatherData} loading={weatherLoading} error={weatherError} />
</div>
```

- [ ] **Step 3: Verify TypeScript compiles without errors**

```bash
cd smartcantine-app/frontend && npx tsc --noEmit
```

Expected output: no errors. Fix any type mismatch before continuing.

- [ ] **Step 4: Commit**

```bash
git add smartcantine-app/frontend/src/app/(dashboard)/predictions/page.tsx
git commit -m "feat: replace manual weather inputs with auto-fetch from Open-Meteo"
```

---

### Task 5: Manual end-to-end verification

- [ ] **Step 1: Start the dev server**

```bash
cd smartcantine-app/frontend && npm run dev
```

- [ ] **Step 2: Verify the happy path**

Navigate to `/predictions`. Expect:
- The three weather inputs (`Température`, `Humidité`, `Vent`) are gone
- A `WeatherBadge` appears with real values loading then populating (e.g. "Météo auto — 8.8°C · 80% humidité · 39.4 km/h")
- Clicking "Lancer la prédiction" sends a request that includes the fetched weather values (check Network tab → Payload)

- [ ] **Step 3: Verify the week prediction**

Switch scope to "Semaine". The weather fetch runs for the next Monday's date. Badge updates. Week prediction includes weather values in each request.

- [ ] **Step 4: Verify the error fallback**

In DevTools → Network, block `archive-api.open-meteo.com` and `api.open-meteo.com`. Reload the page. Expect:
- Badge shows amber warning: "Météo indisponible — valeurs par défaut utilisées (12°C · 65% · 3 km/h)"
- A toast warning appears
- "Lancer la prédiction" still works (uses defaults)

- [ ] **Step 5: Final commit if any fixes were needed**

```bash
git add -p
git commit -m "fix: weather auto-fetch edge cases from manual QA"
```
