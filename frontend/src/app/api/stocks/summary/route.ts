import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET(req: Request) {
  const authHeader = await getAuthHeader();
  const { searchParams } = new URL(req.url);
  const coverageDays = searchParams.get("coverage_days") ?? "5";

  try {
    const res = await fetch(`${API_URL}/stocks/summary?coverage_days=${encodeURIComponent(coverageDays)}`, {
      headers: authHeader,
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: { code: "STOCKS_UNAVAILABLE", message: "Stocks indisponibles." } },
      { status: 503 },
    );
  }
}
