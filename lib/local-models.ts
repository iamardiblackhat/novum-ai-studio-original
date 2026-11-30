export async function localModels(provider: "lmstudio" | "ollama") {
  const base = provider === "lmstudio" ? process.env.LM_STUDIO_BASE_URL || "http://127.0.0.1:1234/v1" : process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
  const headers: Record<string, string> = {};
  if (provider === "lmstudio" && process.env.LM_STUDIO_API_KEY) headers.Authorization = `Bearer ${process.env.LM_STUDIO_API_KEY}`;
  const res = await fetch(`${base.replace(/\/$/, "")}/${provider === "lmstudio" ? "models" : "api/tags"}`, { headers, cache: "no-store", signal: AbortSignal.timeout(2500) });
  if (!res.ok) throw new Error(`${provider} returned HTTP ${res.status}.`);
  const data = await res.json();
  const models: string[] = provider === "lmstudio" ? (data.data || []).map((m: { id: string }) => m.id) : (data.models || []).map((m: { name: string }) => m.name);
  return { base: base.replace(/\/$/, ""), headers, models };
}
