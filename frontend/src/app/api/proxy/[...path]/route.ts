import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

const API_URL = process.env.API_URL || "http://dashboard-api:8000/api";

function buildTargetUrl(request: NextRequest, path: string[]) {
  const target = new URL(`${API_URL}/${path.join("/")}`);
  target.search = request.nextUrl.search;
  return target.toString();
}

async function buildHeaders(request: NextRequest) {
  const headers = new Headers();
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token")?.value;
  const authorization = request.headers.get("authorization");
  const contentType = request.headers.get("content-type");
  const accept = request.headers.get("accept");

  if (authorization) {
    headers.set("authorization", authorization);
  } else if (accessToken) {
    headers.set("authorization", `Bearer ${accessToken}`);
  }

  if (contentType) {
    headers.set("content-type", contentType);
  }
  if (accept) {
    headers.set("accept", accept);
  }

  return headers;
}

async function proxy(request: NextRequest, path: string[]) {
  try {
    const headers = await buildHeaders(request);
    const method = request.method;
    const targetUrl = buildTargetUrl(request, path);
    const init: RequestInit = {
      method,
      headers,
      cache: "no-store",
    };

    if (method !== "GET" && method !== "HEAD") {
      init.body = await request.text();
    }

    const upstream = await fetch(targetUrl, init);
    const body = await upstream.text();
    const response = new NextResponse(body, { status: upstream.status });
    const upstreamType = upstream.headers.get("content-type");

    if (upstreamType) {
      response.headers.set("content-type", upstreamType);
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: { code: "BACKEND_UNREACHABLE", message: "Backend dashboard indisponible." } },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}
