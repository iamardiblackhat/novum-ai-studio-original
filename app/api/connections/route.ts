import { agnesFetch } from "@/lib/agnes-server";
import { localModels } from "@/lib/local-models";
export const dynamic = "force-dynamic";
export async function GET() {
  const [agnes, lmstudio, ollama] = await Promise.allSettled([
    agnesFetch("config").then(async r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); const c = await r.json(); return { connected: true, hasKey: c.has_key, models: c.models }; }),
    localModels("lmstudio").then(c => ({ connected: true, models: c.models })),
    localModels("ollama").then(c => ({ connected: true, models: c.models })),
  ]);
  const state = (r: PromiseSettledResult<unknown>) => r.status === "fulfilled" ? r.value : { connected: false, error: r.reason instanceof Error ? r.reason.message : "Unavailable" };
  return Response.json({ agnes: state(agnes), lmstudio: state(lmstudio), ollama: state(ollama) }, { headers: { "Cache-Control": "no-store" } });
}
