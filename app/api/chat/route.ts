import { NextRequest } from "next/server";
import { localModels } from "@/lib/local-models";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const { messages, model = "auto-local", apiKeys = {} } = await req.json();
    if (!Array.isArray(messages) || !messages.length || messages.some(m => !["user", "assistant", "system"].includes(m.role) || typeof m.content !== "string")) return Response.json({ error: "Valid chat messages are required." }, { status: 400 });
    if (typeof model !== "string") return Response.json({ error: "Model must be a string." }, { status: 422 });
    const errors: string[] = [];
    if (["auto-local", "ollama-local", "lmstudio-local"].includes(model) || model.startsWith("ollama/") || model.startsWith("lmstudio/")) {
      const providers: ("lmstudio" | "ollama")[] = model === "auto-local" ? ["lmstudio", "ollama"] : [model.startsWith("ollama") ? "ollama" : "lmstudio"];
      for (const provider of providers) {
        try {
          const connection = await localModels(provider);
          const explicit = model.includes("/") ? model.slice(model.indexOf("/") + 1) : "";
          const target = explicit || connection.models.find(m => m.toLowerCase().includes("gemma")) || connection.models[0];
          if (!target || !connection.models.includes(target)) throw new Error(`Requested model is not available in ${provider}.`);
          const res = await fetch(`${connection.base}/${provider === "lmstudio" ? "chat/completions" : "api/chat"}`, {
            method: "POST", headers: { ...connection.headers, "Content-Type": "application/json" },
            body: JSON.stringify({ model: target, messages, stream: false }), signal: AbortSignal.timeout(120_000),
          });
          if (!res.ok) throw new Error(`${provider} returned HTTP ${res.status}.`);
          const data = await res.json();
          const content = provider === "lmstudio" ? data.choices?.[0]?.message?.content : data.message?.content;
          if (typeof content !== "string" || !content.trim()) throw new Error(`${provider} returned no text.`);
          return Response.json({ content, modelUsed: `${provider}/${target}` });
        } catch (e) { errors.push(e instanceof Error ? e.message : `${provider} failed.`); }
      }
      return Response.json({ error: `Local chat is unavailable. Start LM Studio or Ollama and load a model. ${errors.join(" ")}` }, { status: 503 });
    }
    // Cloud calls require an explicit provider. Local prompts never fall back to cloud.
    const provider = model.startsWith("groq/") ? "groq" : model.includes("/") ? "openrouter" : "";
    if (!provider) return Response.json({ error: "Select a connected local model or an explicit cloud provider." }, { status: 422 });
    const key = apiKeys[provider] || process.env[provider === "groq" ? "GROQ_API_KEY" : "OPENROUTER_API_KEY"];
    if (typeof key !== "string" || !key.trim()) return Response.json({ error: `Configure your ${provider} API key.` }, { status: 503 });
    const selected = provider === "groq" ? model.slice(5) : model.replace(/^openrouter\//, "");
    const res = await fetch(provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: selected, messages }), signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) return Response.json({ error: `${provider} rejected the request (HTTP ${res.status}).` }, { status: res.status });
    const data = await res.json(); const content = data.choices?.[0]?.message?.content;
    if (!content) return Response.json({ error: `${provider} returned no text.` }, { status: 502 });
    return Response.json({ content, modelUsed: `${provider}/${selected}` });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Chat request failed." }, { status: 503 });
  }
}
