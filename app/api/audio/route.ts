import { NextRequest } from "next/server";
import { agnesFetch, errorText } from "@/lib/agnes-server";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const { text, voice = "en-GB-SoniaNeural", model = "edge-tts" } = await req.json();
    if (typeof text !== "string" || !text.trim() || text.length > 2000) return Response.json({ error: "Enter speech text between 1 and 2,000 characters." }, { status: 422 });
    if (model !== "edge-tts" || !/^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/.test(voice)) return Response.json({ error: "Select Edge TTS and a supported voice. Voice cloning is not connected." }, { status: 422 });
    const params = new URLSearchParams({ voice, text: text.trim() });
    const res = await agnesFetch(`voices/preview?${params}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) return Response.json({ error: errorText(await res.json()) }, { status: res.status });
    if (!res.headers.get("content-type")?.includes("audio/")) throw new Error("Speech service returned no audio.");
    return Response.json({ url: `data:audio/mpeg;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`, text: text.trim(), voice, modelUsed: "Microsoft Edge TTS" });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Speech generation failed." }, { status: 503 });
  }
}
