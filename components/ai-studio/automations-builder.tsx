"use client";
import { FormEvent, useState } from "react";
import { studioJson, waitForAgnesTask } from "@/lib/agnes-client";
export function AutomationsBuilder() {
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [status, setStatus] = useState(""); const [url, setUrl] = useState(""); const [id, setId] = useState("");
  async function trigger(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setUrl(""); setStatus("Submitting workflow…");
    const form = new FormData(e.currentTarget);
    try {
      const data = await fetch("/api/automations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event: form.get("event"), prompt: form.get("prompt") }) }).then(studioJson);
      setId(data.task_id);
      const result = await waitForAgnesTask(data.task_id, task => setStatus(`${task.status}: ${task.current_message || task.current_step || "Waiting for Agnes"}`));
      setUrl(result.url); setStatus("Workflow completed. Video file is ready.");
    } catch (e) { setError(e instanceof Error ? e.message : "Workflow failed."); setStatus(""); }
    finally { setBusy(false); }
  }
  const field = "block w-full rounded border border-white/30 p-3 bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300";
  return <section className="h-full overflow-y-auto max-w-3xl mx-auto p-6 space-y-5" aria-labelledby="automation-title"><h1 id="automation-title" className="text-2xl font-semibold">Video workflow triggers</h1><p>Each submitted event starts a real Agnes pipeline. External apps can POST the same event to /api/automations. On a hosted studio, authenticate with username studio and your studio access password. No scheduled jobs or external email actions are configured.</p><form onSubmit={trigger} className="space-y-4"><label className="block">Event<select name="event" className={field}><option value="video.requested">video.requested · single clip</option><option value="story.requested">story.requested · multi-scene story</option><option value="manuscript.requested">manuscript.requested · script to video</option><option value="poetry.requested">poetry.requested · poetry video</option></select></label><label className="block">Prompt or script<textarea name="prompt" required maxLength={10000} rows={6} className={field} /></label><button className={field} disabled={busy}>{busy ? "Workflow running…" : "Run workflow"}</button></form><p role="status">{status}</p>{id && <p>Saved task: {id}. Open the Agnes workspace to stop or resume it.</p>}{error && <p role="alert" className="text-red-200">{error}</p>}{url && <><video src={url} controls className="w-full" aria-label="Workflow video" /><a className="block underline" href={url} download>Download result</a></>}<h2 className="font-semibold">Webhook payload</h2><pre className="whitespace-pre-wrap border rounded p-3">{'{\n  "event": "video.requested",\n  "prompt": "Describe the video you want"\n}'}</pre></section>;
}
