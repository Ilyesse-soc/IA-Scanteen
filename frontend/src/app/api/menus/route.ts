import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });

  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Corps JSON invalide." } },
      { status: 400 }
    );
  }

  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });

  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
