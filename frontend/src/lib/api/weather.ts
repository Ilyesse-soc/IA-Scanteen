const CANTEEN_LAT = parseFloat(process.env.NEXT_PUBLIC_CANTEEN_LAT ?? "48.7739");
const CANTEEN_LON = parseFloat(process.env.NEXT_PUBLIC_CANTEEN_LON ?? "2.0050");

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
    target < today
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

  if (!data.daily) throw new Error("Open-Meteo returned no daily data");

  return {
    temperature: data.daily.temperature_2m_mean[0] ?? WEATHER_DEFAULTS.temperature,
    humidite: data.daily.relative_humidity_2m_mean[0] ?? WEATHER_DEFAULTS.humidite,
    vent: data.daily.wind_speed_10m_max[0] ?? WEATHER_DEFAULTS.vent,
  };
}
