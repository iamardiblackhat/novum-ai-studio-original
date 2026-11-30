import { NextRequest } from "next/server";
import { agnesFetch, errorText } from "@/lib/agnes-server";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function POST(req: NextRequest) {
  try {
    const { prompt, model, width = 1024, height = 1024 } = await req.json();
    if (typeof prompt !== "string" || !prompt.trim()) return Response.json({ error: "Prompt required." }, { status: 400 });
    if (model && !["agnes", "agnes-image-2.5-flash"].includes(model)) return Response.json({ error: "This image model is not connected. Select Agnes." }, { status: 422 });
    const form = new FormData(); form.set("prompt", prompt.trim()); form.set("size", `${width}x${height}`);
    const res = await agnesFetch("image/generate", { method: "POST", body: form, signal: AbortSignal.timeout(300_000) });
    const data = await res.json();
    if (!res.ok) return Response.json({ error: errorText(data) }, { status: res.status });
    return Response.json({ url: `/api/agnes/image/${data.task_id}`, task_id: data.task_id, prompt: prompt.trim(), modelUsed: "agnes-image-2.5-flash" });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Image request failed." }, { status: 503 });
  }
}
