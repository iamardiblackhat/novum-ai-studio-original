"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { studioJson } from "@/lib/agnes-client";
export function MusicStudio() {
  const [key, setKey] = useState(""); const [job, setJob] = useState(""); const [status, setStatus] = useState(""); const [url, setUrl] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const stopped = useRef(false);
  useEffect(() => () => { stopped.current = true; }, []);
  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setUrl(""); stopped.current = false;
    const form = new FormData(e.currentTarget);
    try {
      const send = (body: object) => fetch("/api/music", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, apiKeys: { replicate: key } }) }).then(studioJson);
      let data = await send({ prompt: form.get("prompt"), duration: Number(form.get("duration")) });
      const id = data.predictionId; setJob(id);
      const deadline = Date.now() + 15 * 60_000;
      while (!data.url) {
        if (stopped.current) return;
        setStatus(`MusicGen: ${data.status}`);
        if (Date.now() > deadline) throw new Error(`Stopped waiting. Your Replicate job is ${id}. Check it in your Replicate account.`);
        await new Promise(r => setTimeout(r, 3000));
        data = await send({ predictionId: id });
      }
      if (!stopped.current) { setUrl(data.url); setStatus("Music ready."); }
    } catch (e) { if (!stopped.current) setError(e instanceof Error ? e.message : "Music generation failed."); }
    finally { if (!stopped.current) setBusy(false); }
  }
  const field = "block w-full border border-white/30 rounded-md p-3 bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300";
  return <section className="h-full overflow-y-auto max-w-3xl mx-auto p-6 space-y-5" aria-labelledby="music-title"><h1 id="music-title" className="text-2xl font-semibold">Music Studio</h1><p>Generate music with Meta MusicGen on Replicate. Requires your Replicate token and available account credit. Requests go to Replicate only when you submit this form.</p><form onSubmit={generate} className="space-y-4"><label className="block">Replicate token (optional when configured on the server)<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} className={field} disabled={busy} /></label><label className="block">Music description<textarea required rows={5} maxLength={5000} name="prompt" className={field} /></label><label className="block">Duration (seconds)<input type="number" name="duration" min={1} max={30} defaultValue={15} className={field} /></label><button className={field} disabled={busy}>{busy ? "Generating music…" : "Generate music"}</button></form>{error && <p role="alert" className="text-red-200">{error}</p>}<p role="status">{status}</p>{job && <p>Replicate job: {job}</p>}{url && <><audio src={url} controls aria-label="Generated music" /><a href={url} target="_blank" rel="noreferrer" className="block underline">Open music file</a></>}</section>;
}
