import { NextResponse } from "next/server";

const MELISSA_API_URL = process.env.AI_API_URL || "http://localhost:8000/api/v1";

export async function GET() {
  try {
    const res = await fetch(`${MELISSA_API_URL}/melissa/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const data = await res.json().catch(() => ({ status: "error", melissa: "error" }));
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      { status: "error", melissa: "offline", detail: "Backend Melissa indisponible." },
      { status: 503 },
    );
  }
}