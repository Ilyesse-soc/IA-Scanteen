"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Topbar } from "@/components/topbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import {
  Sparkles, CalendarRange, BarChart3, Loader2, CheckCircle, LayoutDashboard, Cloud,
} from "lucide-react";
import { toast } from "sonner";

import { createAiPredictionApi } from "@/lib/api/aiPredictions";
import { loadLastCsvImport, saveLastCsvImport } from "@/lib/csv/cantineCsv";
import { apiClient, extractApiError } from "@/lib/api/client";
import type { AiPredictionRequest, AiPredictionResponse } from "@/types";
import { fetchWeatherForDate, WEATHER_DEFAULTS, type WeatherData } from "@/lib/api/weather";

type Scope = "day" | "week";

function formatDateIso(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function nextMonday(from: Date): Date {
  const d = new Date(from);
  const day = d.getDay();
  const daysUntilMonday = (8 - day) % 7 || 7;
  d.setDate(d.getDate() + daysUntilMonday);
  return d;
}

function PredBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="w-full h-2 bg-muted rounded-full">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }}
      />
    </div>
  );
}

function StatCard({
  value,
  label,
  color,
  pct,
}: {
  value: string;
  label: string;
  color?: string;
  pct?: number;
}) {
  return (
    <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
      <p className="text-[11px] text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="font-bold text-2xl leading-none tabular-nums" style={color ? { color } : undefined}>
        {value}
      </p>
      {pct !== undefined && (
        <PredBar pct={pct} color={color ?? "#6366f1"} />
      )}
    </div>
  );
}

function DayResult({ label, result }: { label: string; result: AiPredictionResponse }) {
  const participationPct = Math.round(result.taux_participation_predit * 100);
  const gaspillagePct = Math.round(result.taux_gaspillage_predit * 100);
  const partColor = participationPct < 20 ? "#f59e0b" : participationPct > 85 ? "#22c55e" : "#6366f1";
  const gasColor = gaspillagePct > 30 ? "#ef4444" : gaspillagePct > 15 ? "#f59e0b" : "#22c55e";

  return (
    <Card className="mt-6 border-border shadow-sm">
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <BarChart3 size={18} />
          </div>
          <span className="font-bold text-base text-foreground">Prévision — {label}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <StatCard
            value={`${participationPct} %`}
            label="Taux de participation prédit"
            color={partColor}
            pct={participationPct}
          />
          <StatCard
            value={`${gaspillagePct} %`}
            label="Taux de gaspillage prédit"
            color={gasColor}
            pct={gaspillagePct}
          />
        </div>

        {result.alertes.length > 0 && (
          <div className="space-y-1.5 mb-5">
            {result.alertes.map((alerte, i) => (
              <div key={i} className="text-sm rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-3 py-2 text-amber-800 dark:text-amber-300">
                {alerte}
              </div>
            ))}
          </div>
        )}

        <p className="text-sm text-muted-foreground mb-5">{result.message}</p>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/menu"
            className="inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <CheckCircle size={16} className="mr-1.5" /> Suivre la prédiction
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            <LayoutDashboard size={14} className="mr-1.5" /> Vue d&apos;ensemble
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function WeekResult({
  items,
}: {
  items: Array<{ label: string; result: AiPredictionResponse }>;
}) {
  const avgParticipation = Math.round(
    items.reduce((acc, it) => acc + it.result.taux_participation_predit, 0) / items.length * 100
  );

  return (
    <Card className="mt-6 border-border shadow-sm">
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <CalendarRange size={18} />
          </div>
          <span className="font-bold text-base text-foreground">Prévision hebdomadaire</span>
          <Badge className="ml-auto bg-primary/10 text-primary hover:bg-primary/10">5 jours ouvrés</Badge>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              {["Jour", "Participation", "Gaspillage", "Alertes"].map((h) => (
                <TableHead key={h} className="text-[11px] uppercase tracking-wider">{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((it) => {
              const pp = Math.round(it.result.taux_participation_predit * 100);
              const gp = Math.round(it.result.taux_gaspillage_predit * 100);
              const hi = pp < 20;
              const gasHi = gp > 30;
              return (
                <TableRow key={it.label}>
                  <TableCell className="text-sm font-medium">{it.label}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 min-w-[100px]">
                      <span className={`text-sm font-semibold tabular-nums ${hi ? "text-amber-600" : "text-primary"}`}>
                        {pp} %
                      </span>
                      <PredBar pct={pp} color={hi ? "#f59e0b" : "#6366f1"} />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 min-w-[100px]">
                      <span className={`text-sm font-semibold tabular-nums ${gasHi ? "text-red-600" : "text-green-600"}`}>
                        {gp} %
                      </span>
                      <PredBar pct={gp} color={gasHi ? "#ef4444" : "#22c55e"} />
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-[180px]">
                    {it.result.alertes[0] ?? "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <p className="text-sm text-muted-foreground mt-4">
          Participation moyenne prévue : <strong className="text-foreground">{avgParticipation} %</strong>
        </p>
        <Link
          href="/menu"
          className="mt-4 inline-flex items-center justify-center rounded-lg border border-transparent bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <CheckCircle size={16} className="mr-1.5" /> Suivre la prédiction
        </Link>
      </CardContent>
    </Card>
  );
}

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

const DEFAULT_PARAMS: Omit<AiPredictionRequest, "date" | "temperature" | "humidite" | "vent"> = {
  secteur: 1,
  code_plat: "VBF",
  is_ferie: false,
  is_vacances: false,
};

export default function PredictionsPage() {
  const [scope, setScope] = useState<Scope>("day");
  const [loading, setLoading] = useState(false);
  const [hasResult, setHasResult] = useState(false);
  const [dayResult, setDayResult] = useState<AiPredictionResponse | null>(null);
  const [weekItems, setWeekItems] = useState<Array<{ label: string; result: AiPredictionResponse }> | null>(null);
  const [autoRan, setAutoRan] = useState(false);
  const [importInfo, setImportInfo] = useState<ReturnType<typeof loadLastCsvImport> | null>(null);

  // Editable params (pre-filled from CSV import when available)
  const [params, setParams] = useState<Omit<AiPredictionRequest, "date" | "temperature" | "humidite" | "vent">>(DEFAULT_PARAMS);
  const [weatherData, setWeatherData] = useState<WeatherData>(WEATHER_DEFAULTS);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState(false);

  const tomorrowDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d;
  }, []);

  const selectedDayDate = useMemo(() => {
    const iso = importInfo?.source?.date;
    if (!iso) return tomorrowDate;
    const parsed = new Date(`${iso}T00:00:00`);
    if (!Number.isFinite(parsed.getTime())) return tomorrowDate;
    return parsed >= tomorrowDate ? parsed : tomorrowDate;
  }, [importInfo, tomorrowDate]);

  const selectedDayLabel = useMemo(() => {
    return selectedDayDate.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  }, [selectedDayDate]);

  // Sync params when CSV import arrives
  useEffect(() => {
    if (!importInfo?.payload) return;
    const p = importInfo.payload;
    setParams({
      secteur: p.secteur ?? 1,
      code_plat: p.code_plat ?? "VBF",
      code_entree: p.code_entree,
      code_dessert: p.code_dessert,
      plat: p.plat,
      is_ferie: p.is_ferie ?? false,
      is_vacances: p.is_vacances ?? false,
    });
  }, [importInfo]);

  useEffect(() => {
    const local = loadLastCsvImport();
    if (local) { setImportInfo(local); return; }

    void (async () => {
      try {
        const res = await apiClient.get("/data/csv-imports/latest");
        const data = res.data as {
          importedAt: string;
          sourceFileName: string;
          source: { date: string | null; cantineId: number | null };
          payload: unknown;
        };
        if (!data?.payload || typeof data.payload !== "object") return;
        const mapped = {
          version: 1 as const,
          importedAt: data.importedAt,
          sourceFileName: data.sourceFileName,
          source: { date: data.source?.date ?? null, cantineId: data.source?.cantineId ?? null },
          payload: data.payload as AiPredictionRequest,
        };
        saveLastCsvImport(mapped);
        setImportInfo(mapped);
      } catch (e: unknown) {
        const apiErr = extractApiError(e);
        if (apiErr.code !== "NO_IMPORT") { /* silencieux */ }
      }
    })();
  }, []);

  const buildPayload = useCallback((date: Date): AiPredictionRequest => ({
    date: formatDateIso(date),
    ...params,
    ...weatherData,
  }), [params, weatherData]);

  const runPrediction = useCallback(async () => {
    setLoading(true);
    setHasResult(false);
    setDayResult(null);
    setWeekItems(null);

    try {
      if (scope === "day") {
        const result = await createAiPredictionApi(buildPayload(selectedDayDate));
        setDayResult(result);
        setHasResult(true);
        return;
      }

      const monday = nextMonday(new Date());
      const dates = [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
      const labels = dates.map((d) =>
        d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" })
      );
      const results = await Promise.all(dates.map((d) => createAiPredictionApi(buildPayload(d))));
      setWeekItems(results.map((result, i) => ({ label: labels[i], result })));
      setHasResult(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de la prédiction.");
    } finally {
      setLoading(false);
    }
  }, [scope, selectedDayDate, buildPayload]);

  useEffect(() => {
    if (!importInfo || autoRan || weatherLoading) return;
    setScope("day");
    setAutoRan(true);
    void runPrediction();
  }, [importInfo, autoRan, runPrediction, weatherLoading]);

  useEffect(() => {
    let cancelled = false;
    const dateIso = formatDateIso(selectedDayDate);
    setWeatherLoading(true);
    setWeatherError(false);
    fetchWeatherForDate(dateIso)
      .then((data) => { if (!cancelled) setWeatherData(data); })
      .catch(() => {
        if (!cancelled) {
          setWeatherError(true);
          toast.warning("Météo indisponible — valeurs par défaut utilisées.");
        }
      })
      .finally(() => { if (!cancelled) setWeatherLoading(false); });
    return () => { cancelled = true; };
  }, [selectedDayDate]);

  return (
    <>
      <Topbar title="Prévisions IA" breadcrumb={[{ label: "Dashboard", href: "/" }]} />
      <main className="p-6 space-y-6 min-w-0 max-w-4xl">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Sparkles size={22} />
          </div>
          <div>
            <h2 className="font-bold text-lg text-foreground">Lancer une prédiction</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Estimez la participation et le gaspillage selon les conditions météo et le menu du jour.
              {importInfo ? ` (CSV importé : ${importInfo.sourceFileName})` : " (paramètres par défaut)"}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Paramètres</CardTitle>
            <CardDescription>Météo, menu et contexte du service</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Période */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Période</label>
                <select
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  value={scope}
                  onChange={(e) => { setScope(e.target.value as Scope); setHasResult(false); }}
                >
                  <option value="day">Journée — {selectedDayLabel}</option>
                  <option value="week">Semaine — du lundi au vendredi</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Secteur</label>
                <select
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  value={params.secteur}
                  onChange={(e) => setParams((p) => ({ ...p, secteur: Number(e.target.value) as 1 | 2 | 3 }))}
                >
                  <option value={1}>Secteur 1</option>
                  <option value={2}>Secteur 2</option>
                  <option value={3}>Secteur 3</option>
                </select>
              </div>
            </div>

            {/* Météo */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Météo</label>
              <WeatherBadge data={weatherData} loading={weatherLoading} error={weatherError} />
            </div>

            {/* Menu */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Code plat principal</label>
                <select
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  value={params.code_plat}
                  onChange={(e) => setParams((p) => ({ ...p, code_plat: e.target.value }))}
                >
                  <option value="VBF">VBF — Viande bovine française</option>
                  <option value="VPF">VPF — Viande de porc française</option>
                  <option value="PLC">PLC — Poulet label</option>
                  <option value="AB">AB — Agriculture biologique</option>
                  <option value="EBR">EBR — Élevage biologique</option>
                  <option value="BBC">BBC — Bœuf bio certifié</option>
                  <option value="FLS">FLS — Filière locale saisonnière</option>
                  <option value="INCONNU">Autre / inconnu</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Intitulé du plat (optionnel)</label>
                <input
                  type="text"
                  placeholder="ex : Filet de lieu beurre persillé"
                  value={params.plat ?? ""}
                  onChange={(e) => setParams((p) => ({ ...p, plat: e.target.value || undefined }))}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                />
              </div>
            </div>

            {/* Contexte calendaire */}
            <div className="flex flex-wrap gap-5">
              {[
                { key: "is_ferie", label: "Jour férié" },
                { key: "is_vacances", label: "Vacances scolaires" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={params[key as keyof typeof params] as boolean}
                    onChange={(e) => setParams((p) => ({ ...p, [key]: e.target.checked }))}
                    className="w-4 h-4 rounded border-input"
                  />
                  {label}
                </label>
              ))}
            </div>

            <Button type="button" className="gap-2" disabled={loading} onClick={runPrediction}>
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Calcul en cours…</>
              ) : (
                <><Sparkles size={16} /> Lancer la prédiction</>
              )}
            </Button>
          </CardContent>
        </Card>

        {hasResult && !loading && scope === "day" && dayResult && (
          <DayResult label={selectedDayLabel} result={dayResult} />
        )}
        {hasResult && !loading && scope === "week" && weekItems && (
          <WeekResult items={weekItems} />
        )}
      </main>
    </>
  );
}
