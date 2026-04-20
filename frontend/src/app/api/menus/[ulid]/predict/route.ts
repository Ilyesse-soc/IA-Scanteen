import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:8000/api";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ ulid: string }> }
) {
  const { ulid } = await params;
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  const authHeader: Record<string, string> = {};
  if (token) authHeader["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}/menus/${ulid}/predict`, {
    method: "POST",
    headers: authHeader,
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => null);
  return NextResponse.json(data, { status: res.status });
}
