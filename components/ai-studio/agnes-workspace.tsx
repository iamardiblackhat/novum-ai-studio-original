"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AgnesTask, studioJson } from "@/lib/agnes-client";

const types = { simple: "Single video", creative: "Multi-scene story", manuscript: "Manuscript video", anchor: "Talking presenter", poetry: "Poetry video", simple_image: "Image" };
type Kind = keyof typeof types;
const fieldNames: Record<Kind, string> = { simple: "prompt", creative: "idea", manuscript: "manuscript_text", anchor: "script_text", poetry: "poem_text", simple_image: "prompt" };
const fieldClass = "w-full rounded-md border border-white/25 bg-background p-2 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";
const buttonClass = "rounded-md border border-white/30 px-4 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-50";

export function AgnesWorkspace({ initialKind = "simple" }: { initialKind?: Kind }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [config, setConfig] = useState<{ has_key: boolean; agnes_domain: string; agnes_domains: string[]; models: Record<string, string> } | null>(null);
  const [key, setKey] = useState("");
  const [domain, setDomain] = useState("com");
  const [tasks, setTasks] = useState<AgnesTask[]>([]);
  const [selected, setSelected] = useState<AgnesTask | null>(null);
  const [message, setMessage] = useState("Checking Agnes connection…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("t2v");

  const refresh = useCallback(async () => {
    try {
      const [cfg, list] = await Promise.all([
        fetch("/api/agnes/config", { cache: "no-store" }).then(studioJson),
        fetch("/api/agnes/tasks?limit=50", { cache: "no-store" }).then(studioJson),
      ]);
      setConfig(cfg); setTasks(list.tasks || []);
      setDomain(cfg.agnes_domain);
      setMessage(cfg.has_key ? "Agnes connected. API key configured; generation availability depends on the provider." : "Agnes connected. Add an API key to generate media.");
    } catch (e) { setError(e instanceof Error ? e.message : "Connection failed."); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!selected?.task_id) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const task = await fetch(`/api/agnes/tasks/${selected.task_id}`, { cache: "no-store" }).then(studioJson);
        if (!cancelled) setSelected(task);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Cannot check task."); }
    };
    void poll();
    const timer = setInterval(poll, 4000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [selected?.task_id]);

  async function saveKey(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const domainForm = new FormData(); domainForm.set("domain", domain);
      await fetch("/api/agnes/config/domain", { method: "POST", body: domainForm }).then(studioJson);
      const form = new FormData(); form.set("api_key", key.trim());
      await fetch("/api/agnes/config", { method: "POST", body: form }).then(studioJson);
      setKey(""); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save key."); }
    finally { setBusy(false); }
  }
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const form = new FormData(e.currentTarget);
    for (const [name, value] of Array.from(form.entries())) if (value instanceof File && value.size === 0) form.delete(name);
    if (kind === "simple" && mode !== "t2v") {
      const required = mode === "keyframes" ? "first_frame_image" : "reference_images";
      if (!form.has(required)) { setError("Add the required image for this video mode."); setBusy(false); return; }
    }
    if (kind === "creative" || kind === "poetry") {
      const count = Number(form.get("scene_count") || 3);
      form.set("scene_durations_json", JSON.stringify(Array(count).fill(5)));
    }
    try {
      const path = kind === "simple_image" ? "image/generate" : `tasks/${kind}`;
      const data = await fetch(`/api/agnes/${path}`, { method: "POST", body: form }).then(studioJson);
      setSelected(await fetch(`/api/agnes/tasks/${data.task_id}`).then(studioJson));
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Generation request failed."); }
    finally { setBusy(false); }
  }
  async function control(action: "stop" | "resume") {
    if (!selected) return;
    setBusy(true); setError("");
    try {
      await fetch(`/api/agnes/tasks/${selected.task_id}/${action}`, { method: "POST" }).then(studioJson);
      setSelected(await fetch(`/api/agnes/tasks/${selected.task_id}`).then(studioJson)); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Task action failed."); }
    finally { setBusy(false); }
  }
  const longVideo = !["simple", "simple_image"].includes(kind);
  const completed = selected?.status === "completed" && selected.final_video_file;
  const media = selected ? `/api/agnes/${selected.task_type === "image" ? "image" : "video"}/${selected.task_id}` : "";

  return <section aria-labelledby="agnes-title" className="h-full overflow-y-auto p-4 md:p-8 space-y-6 max-w-6xl mx-auto">
    <header><h1 id="agnes-title" className="text-2xl font-semibold">Agnes workspace</h1><p className="text-sm mt-2" role="status">{message}</p></header>
    {error && <p role="alert" className="rounded-md border border-red-400 p-3 text-red-200">{error}</p>}
    <details open={!config?.has_key} className="border border-white/20 rounded-lg p-4">
      <summary className="cursor-pointer font-medium">Connection and API key</summary>
      <p className="my-3 text-sm">The key is saved by your Agnes service and is never stored in browser storage. Get a key from <a className="underline" href="https://platform.agnes-ai.com" target="_blank" rel="noreferrer">Agnes AI</a>. Match the domain to the site that issued your key.</p>
      <form onSubmit={saveKey} className="space-y-3">
        <label className="block">API domain<select value={domain} onChange={e => setDomain(e.target.value)} className={fieldClass}>{(config?.agnes_domains || ["com", "cn"]).map(d => <option key={d} value={d}>{d}</option>)}</select></label>
        <label className="block" htmlFor="agnes-key">Agnes API key</label><input id="agnes-key" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} required className={fieldClass} />
        <button className={buttonClass} disabled={busy || !key.trim()}>Save key</button>
      </form>
      <p className="text-sm mt-3">Selected models: {config ? Object.entries(config.models).filter(([k]) => ["video", "image", "text"].includes(k)).map(([k, v]) => `${k}: ${v}`).join(" · ") : "Unavailable"}</p>
    </details>
    <div className="grid lg:grid-cols-2 gap-6">
      <form onSubmit={create} className="space-y-4 border border-white/20 rounded-lg p-4" key={kind}>
        <label className="block">Task type<select value={kind} onChange={e => { setKind(e.target.value as Kind); setMode("t2v"); }} className={fieldClass}>{Object.entries(types).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label className="block">{kind === "anchor" ? "Presenter script" : kind === "manuscript" ? "Manuscript" : kind === "poetry" ? "Poem" : "Description"}<textarea name={fieldNames[kind]} required rows={5} maxLength={kind === "simple_image" ? 5000 : 10000} className={fieldClass} /></label>
        {kind === "simple" && <>
          <label className="block">Video mode<select name="mode" value={mode} onChange={e => setMode(e.target.value)} className={fieldClass}><option value="t2v">Text to video</option><option value="i2v">Image to video</option><option value="ti2vid">Reference images</option><option value="keyframes">First and last frames</option></select></label>
          <label className="block">Duration (seconds)<input name="duration" type="number" min={4} max={12} defaultValue={5} className={fieldClass} /></label>
          {["i2v", "ti2vid"].includes(mode) && <label className="block">Reference images<input className={fieldClass} type="file" name="reference_images" accept="image/png,image/jpeg,image/webp" multiple required /></label>}
          {mode === "keyframes" && <><label className="block">First frame<input className={fieldClass} type="file" name="first_frame_image" accept="image/*" required /></label><label className="block">Last frame (optional)<input className={fieldClass} type="file" name="last_frame_image" accept="image/*" /></label></>}
        </>}
        {kind === "simple_image" ? <label className="block">Image size<select name="size" className={fieldClass}><option>1024x1024</option><option>768x1152</option><option>1152x768</option><option>1024x1792</option><option>1792x1024</option></select></label> : <label className="block">Aspect ratio<select name="video_width" className={fieldClass} onChange={e => { const height = e.currentTarget.form?.elements.namedItem("video_height") as HTMLInputElement; if (height) height.value = e.target.value === "1280" ? "720" : "1280"; }}><option value="1280">Landscape 16:9</option><option value="720">Portrait 9:16</option></select><input type="hidden" name="video_height" defaultValue="720" /></label>}
        {kind === "simple_image" && <label className="block">Reference images (optional)<input className={fieldClass} type="file" name="reference_images" accept="image/*" multiple /></label>}
        {["creative", "poetry"].includes(kind) && <label className="block">Scenes (5 seconds each)<input className={fieldClass} type="number" name="scene_count" min={1} max={30} defaultValue={3} /></label>}
        {kind === "anchor" && <><label className="block">Presenter description<input className={fieldClass} name="anchor_prompt" required /></label><label className="block">Presenter reference images (optional)<input className={fieldClass} type="file" name="anchor_reference_images" accept="image/*" multiple /></label></>}
        {longVideo && <><label className="block">Narration<select className={fieldClass} name="audio_enabled"><option value="true">Enabled</option><option value="false">Disabled</option></select></label><label className="block">Narration voice<input className={fieldClass} name="audio_voice" defaultValue="en-GB-SoniaNeural" /></label><input type="hidden" name="audio_lang" value="en" /><label className="block">Subtitles<select className={fieldClass} name="subtitle_enabled"><option value="true">Enabled</option><option value="false">Disabled</option></select></label></>}
        <button className={buttonClass} disabled={busy || !config?.has_key}>{busy ? "Sending request…" : "Generate"}</button>
        <p className="text-sm">Video jobs run in Agnes and remain saved when you close this page. Image requests wait for the provider response.</p>
      </form>
      <div className="space-y-4">
        <div className="border border-white/20 rounded-lg p-4 space-y-3" aria-live="polite" aria-atomic="true">
          <h2 className="font-semibold">Selected task</h2>
          {selected ? <><p>{selected.task_id} · {selected.status}</p><p>{selected.current_message}</p><p className="text-sm">{selected.current_step}</p>
            {completed && <>{selected.task_type === "image" ? <img src={media} alt={selected.prompt || "Generated image"} /> : <video src={media} controls preload="metadata" className="w-full" aria-label="Generated video" />}<a className="underline block" href={media} download>Download result</a></>}
            <div className="flex gap-3">{!["completed", "failed", "stopped"].includes(selected.status) && <button className={buttonClass} type="button" onClick={() => control("stop")} disabled={busy}>Stop task</button>}{selected.active === false && selected.status !== "completed" && <button className={buttonClass} type="button" onClick={() => control("resume")} disabled={busy}>Resume task</button>}<a className="underline p-2" href={`/api/agnes/tasks/${selected.task_id}/diagnostics`} target="_blank" rel="noreferrer">Diagnostics</a></div>
          </> : <p>Select a saved task or create one.</p>}
        </div>
        <div className="border border-white/20 rounded-lg p-4"><div className="flex justify-between items-center"><h2 className="font-semibold">Saved tasks</h2><button type="button" className={buttonClass} onClick={() => { setError(""); void refresh(); }}>Refresh</button></div><ul className="mt-3 space-y-2">{tasks.map(task => <li key={task.task_id}><button type="button" className={`${buttonClass} w-full text-left`} onClick={() => setSelected(task)}>{task.creative_name || task.task_id} · {task.task_type} · {task.status}</button></li>)}</ul>{tasks.length === 0 && <p className="mt-3">No saved tasks returned.</p>}</div>
      </div>
    </div>
  </section>;
}
