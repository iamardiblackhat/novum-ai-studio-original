// Server-only connection. Never accept a destination URL from a browser request.
export function agnesUrl(path: string): URL {
  const base = new URL(process.env.AGNES_BASE_URL || "http://127.0.0.1:8765");
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
    throw new Error("AGNES_BASE_URL must be an HTTP(S) service URL without credentials or a query.");
  }
  return new URL(`${base.pathname.replace(/\/$/, "")}/api/${path}`, base.origin);
}

export async function agnesFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("X-Agnes-UI-Lang", "en");
  // Optional gateway credential for a privately hosted Agnes service.
  if (process.env.AGNES_SERVICE_TOKEN) headers.set("Authorization", `Bearer ${process.env.AGNES_SERVICE_TOKEN}`);
  try {
    return await fetch(agnesUrl(path), {
      ...init, headers, cache: "no-store", redirect: "error",
      signal: init.signal || AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error("Cannot reach Agnes. Start its Python service and check AGNES_BASE_URL on the studio server.");
  }
}

export function errorText(data: unknown): string {
  if (typeof data === "string") return data;
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.detail)) return obj.detail.map((d) => `${d.loc?.join(".")}: ${d.msg}`).join("; ");
    if (typeof obj.detail === "string") return /configure an API Key first/i.test(obj.detail) ? "Add your Agnes API key in the Agnes workspace." : obj.detail;
    if (typeof obj.error === "string") return obj.error;
  }
  return "Agnes rejected the request.";
}
