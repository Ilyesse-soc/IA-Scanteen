import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET() {
  const authHeader = await getAuthHeader();

  try {
    const res = await fetch(`${API_URL}/dashboard/summary`, {
      headers: authHeader,
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);

    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: { code: "DASHBOARD_UNAVAILABLE", message: "Dashboard indisponible." } },
      { status: 503 },
    );
  }
}
