"use client";
import { ChangeEvent, useEffect, useRef, useState } from "react";

interface Clip { id: string; name: string; url: string; duration: number; start: number; end: number }
export function VideoEditor() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [output, setOutput] = useState<{ url: string; extension: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const urls = useRef(new Set<string>());
  const cancelRef = useRef(false);
  useEffect(() => () => { cancelRef.current = true; for (const url of urls.current) URL.revokeObjectURL(url); }, []);
  const control = "rounded border border-white/30 bg-background px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-50";
  async function add(e: ChangeEvent<HTMLInputElement>) {
    setError("");
    for (const file of Array.from(e.target.files || [])) {
      const url = URL.createObjectURL(file); urls.current.add(url);
      try {
        const meta = document.createElement("video"); meta.preload = "metadata";
        await new Promise<void>((resolve, reject) => { meta.onloadedmetadata = () => resolve(); meta.onerror = () => reject(new Error(`Cannot decode ${file.name}.`)); meta.src = url; });
        if (!Number.isFinite(meta.duration) || meta.duration <= 0) throw new Error(`Invalid duration: ${file.name}`);
        setClips(prev => [...prev, { id: crypto.randomUUID(), name: file.name, url, duration: meta.duration, start: 0, end: meta.duration }]);
        meta.removeAttribute("src"); meta.load();
      } catch (e) { URL.revokeObjectURL(url); urls.current.delete(url); setError(e instanceof Error ? e.message : "Cannot open video."); }
    }
    e.target.value = "";
  }
  function update(id: string, field: "start" | "end", value: number) { setClips(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c)); }
  async function exportVideo() {
    if (!clips.length || busy) return;
    if (clips.some(c => c.start < 0 || c.end > c.duration || c.end <= c.start)) { setError("Each clip needs a valid start and end time within its duration."); return; }
    setBusy(true); setError(""); setOutput(null); cancelRef.current = false;
    let workingVideo: HTMLVideoElement | undefined; let recorder: MediaRecorder | undefined; let audio: AudioContext | undefined; let stream: MediaStream | undefined; let timer = 0;
    try {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error("This browser cannot export video. Use a current Chrome, Edge, or Firefox browser.");
      const mime = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(t => MediaRecorder.isTypeSupported(t));
      if (!mime) throw new Error("No supported video recording format in this browser.");
      // Create a separate element for each export so AudioContext sources are never reused.
      const video = document.createElement("video"); workingVideo = video; video.playsInline = true; video.preload = "auto";
      const canvas = canvasRef.current!; const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable.");
      canvas.width = 1280; canvas.height = 720;
      stream = canvas.captureStream(30);
      audio = new AudioContext(); await audio.resume();
      const source = audio.createMediaElementSource(video); const destination = audio.createMediaStreamDestination(); source.connect(destination);
      for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
      const chunks: Blob[] = [];
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const stopped = new Promise<void>((resolve, reject) => { recorder!.onstop = () => resolve(); recorder!.onerror = () => reject(new Error("Video recording failed.")); });
      stopped.catch(() => {});
      let recordingStarted = false;
      for (let index = 0; index < clips.length; index++) {
        if (cancelRef.current) throw new Error("Export cancelled.");
        const clip = clips[index];
        if (recordingStarted) recorder.pause();
        await new Promise<void>((resolve, reject) => { video.onloadeddata = () => resolve(); video.onerror = () => reject(new Error(`Cannot play ${clip.name}.`)); video.src = clip.url; video.load(); });
        video.currentTime = clip.start;
        if (clip.start > 0) await new Promise<void>(resolve => { video.onseeked = () => resolve(); });
        const draw = () => {
          context.fillStyle = "black"; context.fillRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
          const width = video.videoWidth * scale; const height = video.videoHeight * scale;
          context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        };
        draw();
        if (!recordingStarted) { recorder.start(1000); recordingStarted = true; } else { recorder.resume(); }
        await video.play();
        setProgress(`Exporting clip ${index + 1} of ${clips.length}. Keep this tab visible.`);
        await new Promise<void>((resolve, reject) => {
          const tick = () => {
            if (cancelRef.current) { video.pause(); reject(new Error("Export cancelled.")); return; }
            draw();
            if (video.currentTime >= clip.end || video.ended) { video.pause(); resolve(); return; }
            if (video.error) { reject(new Error(`Playback failed for ${clip.name}.`)); return; }
            timer = requestAnimationFrame(tick);
          }; tick();
        });
      }
      recorder.stop(); await stopped;
      video.pause(); video.removeAttribute("src"); video.load();
      if (cancelRef.current) throw new Error("Export cancelled.");
      const blob = new Blob(chunks, { type: mime }); if (!blob.size) throw new Error("Export produced an empty file.");
      const url = URL.createObjectURL(blob); urls.current.add(url); setOutput({ url, extension: mime.includes("mp4") ? "mp4" : "webm" }); setProgress("Export ready.");
    } catch (e) { setError(e instanceof Error ? e.message : "Export failed."); setProgress(""); }
    finally {
      cancelAnimationFrame(timer);
      if (workingVideo) { workingVideo.pause(); workingVideo.removeAttribute("src"); workingVideo.load(); }
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getTracks().forEach(t => t.stop()); await audio?.close(); setBusy(false);
    }
  }
  return <section className="h-full overflow-y-auto max-w-4xl mx-auto p-6 space-y-5" aria-labelledby="editor-title"><h1 id="editor-title" className="text-2xl font-semibold">Video editor</h1><p>Upload real clips, trim them, arrange their order, and export one video with the clips’ audio. Export runs in your browser at playback speed, at 1280 × 720. Source proportions are preserved with black borders.</p><label className="block">Add video clips<input className="block mt-2" type="file" accept="video/*" multiple onChange={add} disabled={busy} /></label>{error && <p role="alert" className="text-red-200">{error}</p>}<ol className="space-y-3">{clips.map((clip, index) => <li key={clip.id} className="border border-white/20 rounded p-3 space-y-3"><h2>{index + 1}. {clip.name} · {clip.duration.toFixed(1)}s</h2><div className="flex flex-wrap gap-3"><label>Start (seconds)<input className={`${control} block w-28`} type="number" min={0} max={clip.duration} step="0.1" value={clip.start} onChange={e => update(clip.id, "start", Number(e.target.value))} disabled={busy} /></label><label>End (seconds)<input className={`${control} block w-28`} type="number" min={0} max={clip.duration} step="0.1" value={clip.end} onChange={e => update(clip.id, "end", Number(e.target.value))} disabled={busy} /></label><button className={control} disabled={busy || index === 0} onClick={() => setClips(prev => { const next = [...prev]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; })}>Move up</button><button className={control} disabled={busy} onClick={() => { if (videoRef.current) { videoRef.current.src = clip.url; videoRef.current.currentTime = clip.start; } }}>Preview</button><button className={control} disabled={busy} onClick={() => setClips(prev => prev.filter(c => c.id !== clip.id))}>Remove</button></div></li>)}</ol><video ref={videoRef} controls className="w-full" aria-label="Source clip preview" /><canvas ref={canvasRef} className={busy ? "w-full" : "hidden"} aria-label="Export frames" /><div className="flex gap-3"><button className={control} disabled={busy || !clips.length} onClick={exportVideo}>{busy ? "Exporting…" : "Export combined video"}</button>{busy && <button className={control} onClick={() => { cancelRef.current = true; }}>Cancel export</button>}</div><p role="status">{progress}</p>{output && <><video src={output.url} controls className="w-full" aria-label="Exported video" /><a className="block underline" href={output.url} download={`studio-export.${output.extension}`}>Download exported video</a></>}</section>;
}
