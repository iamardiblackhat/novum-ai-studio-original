import { agnesFetch } from "@/lib/agnes-server";
import { localModels } from "@/lib/local-models";
export const dynamic = "force-dynamic";
export async function GET() {
  const [agnes, lmstudio, ollama] = await Promise.allSettled([
    agnesFetch("config").then(async r => { if (!r.ok) throw new Error("Agnes unavailable"); return r.json(); }),
    localModels("lmstudio"), localModels("ollama"),
  ]);
  const chat = [lmstudio, ollama].flatMap((result, i) => result.status === "fulfilled" ? result.value.models.map(id => ({ id: `${i === 0 ? "lmstudio" : "ollama"}/${id}`, name: id, provider: i === 0 ? "lmstudio" : "ollama" })) : []);
  const config = agnes.status === "fulfilled" ? agnes.value : null;
  return Response.json({
    chat,
    image: config ? [{ id: "agnes", name: config.models.image, provider: "agnes", configured: config.has_key }] : [],
    video: config ? [{ id: "agnes", name: config.models.video, provider: "agnes", configured: config.has_key }] : [],
    audio: [{ id: "edge-tts", name: "Microsoft Edge TTS", provider: "agnes", connected: !!config }],
    music: [{ id: "replicate/musicgen", name: "Meta MusicGen", provider: "replicate", requiresKey: true }],
  }, { headers: { "Cache-Control": "no-store" } });
}
