import { NextRequest } from "next/server";
import { agnesFetch, errorText } from "@/lib/agnes-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Expose only the operations used by the studio; no arbitrary upstream proxy.
const readable = /^(health|models|voices|config|tasks|tasks\/[a-f0-9]{12}(\/(diagnostics|artifacts))?|(video|image)\/[a-f0-9]{12}|tasks\/[a-f0-9]{12}\/artifacts\/[^/]+\/file)$/;
const writable = /^(config(\/(domain|models))?|tasks\/(simple|creative|manuscript|anchor|poetry)|image\/generate|tasks\/[a-f0-9]{12}\/(stop|resume))$/;

type Context = { params: Promise<{ path: string[] }> };
async function forward(req: NextRequest, context: Context) {
  const { path } = await context.params;
  const route = path.join("/");
  if (!(req.method === "GET" ? readable : writable).test(route)) {
    return Response.json({ error: "Unsupported Agnes operation." }, { status: 404 });
  }
  if (req.method !== "GET") {
    const origin = req.headers.get("origin");
    if (origin && origin !== `${req.nextUrl.protocol}//${req.headers.get("host") || req.nextUrl.host}`) {
      return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
    }
  }
  try {
    const headers = new Headers();
    for (const name of ["content-type", "range", "if-range"]) {
      const value = req.headers.get(name);
      if (value) headers.set(name, value);
    }
    const upstream = await agnesFetch(route + req.nextUrl.search, {
      method: req.method, headers,
      body: req.method === "GET" ? undefined : await req.arrayBuffer(),
      signal: AbortSignal.timeout(route === "image/generate" ? 300_000 : 30_000),
    });
    if (!upstream.ok && upstream.headers.get("content-type")?.includes("application/json")) return Response.json({ error: errorText(await upstream.json()) }, { status: upstream.status });
    const out = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"]) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Agnes is unavailable." }, { status: 503 });
  }
}
export const GET = forward;
export const POST = forward;
