import { NextRequest } from "next/server";
import { agnesFetch, errorText } from "@/lib/agnes-server";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  try {
    const { prompt, model, duration = 5 } = await req.json();
    if (typeof prompt !== "string" || !prompt.trim()) return Response.json({ error: "Prompt required." }, { status: 400 });
    if (model && !["agnes", "agnes-video-2.5-flash", "agnes-video-2.5"].includes(model)) {
      return Response.json({ error: "This video model is not connected. Select Agnes." }, { status: 422 });
    }
    if (!Number.isInteger(duration) || duration < 4 || duration > 12) return Response.json({ error: "Duration must be an integer from 4 to 12 seconds." }, { status: 422 });
    const form = new FormData();
    form.set("prompt", prompt.trim()); form.set("duration", String(duration)); form.set("mode", "t2v");
    const res = await agnesFetch("tasks/simple", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) return Response.json({ error: errorText(data) }, { status: res.status });
    return Response.json({ task_id: data.task_id, status: "queued", prompt: prompt.trim(), duration }, { status: 202 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Video request failed." }, { status: 503 });
  }
}
