"use client";
import { FormEvent, useState } from "react";
import { studioJson } from "@/lib/agnes-client";
export function SpeechStudio() {
  const [audio, setAudio] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setAudio("");
    const form = new FormData(e.currentTarget);
    try { const data = await fetch("/api/audio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: form.get("text"), voice: form.get("voice"), model: "edge-tts" }) }).then(studioJson); setAudio(data.url); }
    catch (e) { setError(e instanceof Error ? e.message : "Speech generation failed."); }
    finally { setBusy(false); }
  }
  const field = "block w-full border border-white/30 rounded-md p-3 bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300";
  return <section className="h-full overflow-y-auto max-w-3xl mx-auto p-6 space-y-5" aria-labelledby="speech-title"><h1 id="speech-title" className="text-2xl font-semibold">Speech Studio</h1><p>Generate speech through Microsoft Edge TTS using your Agnes service. Voice cloning and podcast assembly are not connected.</p><form onSubmit={generate} className="space-y-4"><label className="block">Script<textarea required maxLength={2000} rows={7} name="text" className={field} /></label><label className="block">Voice<select name="voice" className={field}><option value="en-GB-SoniaNeural">Sonia · British English</option><option value="en-GB-RyanNeural">Ryan · British English</option><option value="en-US-JennyNeural">Jenny · US English</option></select></label><button className={field} disabled={busy}>{busy ? "Generating speech…" : "Generate speech"}</button></form>{error && <p role="alert" className="text-red-200">{error}</p>}{audio && <><audio src={audio} controls aria-label="Generated speech" /><a className="block underline" href={audio} download="speech.mp3">Download speech</a></>}</section>;
}
