import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

async function getAuthHeader(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ ulid: string }> }
) {
  const { ulid } = await params;
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ ulid: string }> }
) {
  const { ulid } = await params;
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

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeader },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ ulid: string }> }
) {
  const { ulid } = await params;
  const authHeader = await getAuthHeader();

  const res = await fetch(`${API_URL}/menus/${ulid}`, {
    method: "DELETE",
    headers: authHeader,
    signal: AbortSignal.timeout(10_000),
  });

  if (res.status === 204) return new NextResponse(null, { status: 204 });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
