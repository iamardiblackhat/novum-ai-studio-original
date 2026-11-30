import { NextRequest } from "next/server";
import { agnesFetch, errorText } from "@/lib/agnes-server";
export const dynamic = "force-dynamic";
const events = {
  "video.requested": { path: "tasks/simple", field: "prompt" },
  "story.requested": { path: "tasks/creative", field: "idea" },
  "manuscript.requested": { path: "tasks/manuscript", field: "manuscript_text" },
  "poetry.requested": { path: "tasks/poetry", field: "poem_text" },
} as const;
export async function GET() { return Response.json({ events: Object.keys(events), authentication: "Hosted access uses HTTP Basic auth: username studio, password STUDIO_ACCESS_TOKEN." }); }
export async function POST(req: NextRequest) {
  try {
    const { event, prompt } = await req.json();
    if (typeof event !== "string" || !Object.hasOwn(events, event)) return Response.json({ error: "Unsupported event." }, { status: 422 });
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 10000) return Response.json({ error: "A prompt between 1 and 10,000 characters is required." }, { status: 422 });
    const workflow = events[event as keyof typeof events];
    const form = new FormData(); form.set(workflow.field, prompt.trim());
    if (event !== "video.requested") { form.set("audio_lang", "en"); form.set("audio_voice", "en-GB-SoniaNeural"); }
    const res = await agnesFetch(workflow.path, { method: "POST", body: form }); const data = await res.json();
    if (!res.ok) return Response.json({ error: errorText(data) }, { status: res.status });
    return Response.json({ event, task_id: data.task_id, status: "queued", statusUrl: `/api/agnes/tasks/${data.task_id}` }, { status: 202 });
  } catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Workflow failed." }, { status: 503 }); }
}
