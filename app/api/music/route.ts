import { NextRequest } from "next/server";
export const dynamic = "force-dynamic";
// Published MusicGen version: https://replicate.com/meta/musicgen/api/api-reference
const version = "671ac645ce5e552cc63a54a2bbff63fcf798043055d2dac5fc9e36a837eedcfb";
export async function POST(req: NextRequest) {
  try {
    const { prompt, duration = 15, predictionId, apiKeys = {} } = await req.json();
    const key = apiKeys.replicate || process.env.REPLICATE_API_TOKEN || process.env.REPLICATE_API_KEY;
    if (typeof key !== "string" || !key.trim()) return Response.json({ error: "Configure a Replicate API token to generate music." }, { status: 503 });
    if (predictionId && (typeof predictionId !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(predictionId))) return Response.json({ error: "Invalid music job ID." }, { status: 422 });
    if (!predictionId && (typeof prompt !== "string" || !prompt.trim() || prompt.length > 5000 || !Number.isInteger(duration) || duration < 1 || duration > 30)) return Response.json({ error: "Enter a music prompt and duration between 1 and 30 seconds." }, { status: 422 });
    const res = await fetch(`https://api.replicate.com/v1/predictions${predictionId ? `/${predictionId}` : ""}`, {
      method: predictionId ? "GET" : "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: predictionId ? undefined : JSON.stringify({ version: process.env.MUSICGEN_VERSION || version, input: { prompt: prompt.trim(), duration, model_version: "stereo-large", output_format: "mp3", normalization_strategy: "peak" } }),
      signal: AbortSignal.timeout(30_000), cache: "no-store",
    });
    if (!res.ok) return Response.json({ error: `Replicate returned HTTP ${res.status}. Check the token, account balance, and model access.` }, { status: res.status });
    const data = await res.json();
    if (["failed", "canceled"].includes(data.status)) return Response.json({ error: data.error || `Music job ${data.status}.` }, { status: 502 });
    const url = Array.isArray(data.output) ? data.output[0] : data.output;
    if (data.status === "succeeded" && (typeof url !== "string" || !url.startsWith("https://"))) return Response.json({ error: "Music job returned no audio URL." }, { status: 502 });
    return Response.json({ predictionId: data.id, status: data.status, url: data.status === "succeeded" ? url : undefined, modelUsed: "Meta MusicGen · Replicate" }, { status: data.status === "succeeded" ? 200 : 202 });
  } catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Music request failed." }, { status: 503 }); }
}
