"use client";

import { waitForAgnesTask, studioJson } from "@/lib/agnes-client";
import { useRef, useState } from "react";
import {
  Video,
  Image as ImageIcon,
  AudioLines,
  ArrowUp,
  Play,
  Loader2,
  CheckCircle2,
  Volume2,
  ArrowRight,
  Clapperboard,
} from "lucide-react";
import { toast } from "sonner";

interface DashboardProps {
  onNavigate: (sectionId: string) => void;
}

type Mode = "video" | "image" | "voice";

interface FeedItem {
  id: string;
  kind: "video" | "image";
  src: string;
  poster?: string;
  prompt: string;
  model: string;
  studio: string;
}

const FEED: FeedItem[] = [
  {
    id: "studio-film",
    kind: "video",
    src: "/omnelia-assets/assets/showcase/omnelia-studio-film.mp4",
    poster: "/omnelia-assets/assets/showcase/desk-adventure-poster.webp",
    prompt: "Omnelia SI studio film",
    model: "Existing studio asset",
    studio: "video-gen",
  },
  {
    id: "desk-adventure",
    kind: "image",
    src: "/omnelia-assets/assets/showcase/desk-adventure-poster.webp",
    prompt: "Desk adventure key art",
    model: "Existing studio asset",
    studio: "image-gen",
  },
  {
    id: "intelligence",
    kind: "image",
    src: "/omnelia-assets/assets/generated/intelligence-1280.webp",
    prompt: "Intelligence series — generated still",
    model: "Existing studio asset",
    studio: "image-gen",
  },
  {
    id: "mascot-hero",
    kind: "image",
    src: "/omnelia-assets/assets/generated/mascot-1280.webp",
    prompt: "Omnelia mascot — studio render",
    model: "Brand asset",
    studio: "image-gen",
  },
  {
    id: "mascot-cutout",
    kind: "image",
    src: "/omnelia-assets/assets/generated/mascot-cutout-640.webp",
    prompt: "Omnelia mascot — transparent cutout",
    model: "Brand asset",
    studio: "image-gen",
  },
  {
    id: "ardi-sec",
    kind: "image",
    src: "/omnelia-assets/assets/mascots/ardi-sec-glass-640.webp",
    prompt: "ARDI Sec mascot — glass render",
    model: "Brand asset",
    studio: "ardi-sec",
  },
];

const MODE_TABS: { id: Mode; label: string; icon: typeof Video }[] = [
  { id: "video", label: "Video", icon: Video },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "voice", label: "Voice", icon: AudioLines },
];

const VIDEO_MODELS = [{ id: "agnes", label: "Agnes · configured video model" }];
const IMAGE_MODELS = [{ id: "agnes", label: "Agnes · image generation" }];
const VOICE_MODELS = [
  { id: "en-GB-SoniaNeural", label: "en-GB-SoniaNeural" },
  { id: "en-GB-RyanNeural", label: "en-GB-RyanNeural" },
  { id: "en-US-JennyNeural", label: "en-US-JennyNeural" },
];

const PLACEHOLDERS: Record<Mode, string> = {
  video: "A slow dolly shot through a rainy neon street at night, reflections on wet asphalt...",
  image: "Product shot of a ceramic pour-over set on a walnut table, soft window light...",
  voice: "Enter your script for Edge TTS speech…",
};

function FeedVideo({ item }: { item: FeedItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  return (
    <video
      ref={ref}
      src={item.src}
      poster={item.poster}
      muted
      loop
      playsInline
      preload="metadata"
      className="block w-full h-auto"
      onMouseEnter={() => ref.current?.play().catch(() => {})}
      onMouseLeave={() => ref.current?.pause()}
    />
  );
}

export function StudioDashboard({ onNavigate }: DashboardProps) {
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<Mode>("video");
  const [videoModel, setVideoModel] = useState(VIDEO_MODELS[0].id);
  const [imageModel, setImageModel] = useState(IMAGE_MODELS[0].id);
  const [voiceModel, setVoiceModel] = useState(VOICE_MODELS[0].id);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<{
    kind: "video" | "image" | "voice";
    url?: string;
    model: string;
  } | null>(null);

  const models = mode === "video" ? VIDEO_MODELS : mode === "image" ? IMAGE_MODELS : VOICE_MODELS;
  const activeModel =
    mode === "video" ? videoModel : mode === "image" ? imageModel : voiceModel;
  const setActiveModel =
    mode === "video" ? setVideoModel : mode === "image" ? setImageModel : setVoiceModel;

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error("Write a prompt first");
      return;
    }
    setIsGenerating(true);
    try {
      if (mode === "video") {
        const res = await fetch("/api/video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, model: videoModel }),
        });
        let data = await studioJson(res);
        if (data.task_id && !data.url) data = { ...data, ...await waitForAgnesTask(data.task_id) };
        if (!data.url) throw new Error("Agnes returned no video file.");
        setResult({ kind: "video", url: data.url, model: data.modelUsed || videoModel });
        toast.success("Video ready");
      } else if (mode === "image") {
        const res = await fetch("/api/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt, model: imageModel }),
        });
        const data = await studioJson(res);
        if (!data.url) throw new Error(data.error || "Image generation failed");
        setResult({ kind: "image", url: data.url, model: data.modelUsed || imageModel });
        toast.success("Image ready");
      } else {
        const res = await fetch("/api/audio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: prompt, voice: voiceModel }),
        });
        const data = await studioJson(res);
        if (!data.url) throw new Error(data.error || "Voice synthesis failed");
        setResult({ kind: "voice", url: data.url, model: data.voice || voiceModel });
        toast.success("Voice ready");
      }
    } catch (err: any) {
      toast.error(err.message || "Generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090b11] text-[#f1f5f9]">
      <div className="mx-auto w-full max-w-5xl px-4 md:px-8 py-10 md:py-16">
        {/* Composer */}
        <div className="text-center mb-8">
          <h1 className="font-serif text-3xl md:text-5xl font-semibold tracking-tight text-white">
            What do you want to <span className="italic text-[#57f1ef]">create</span>?
          </h1>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0e121d]/90 backdrop-blur-xl shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] overflow-hidden">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder={PLACEHOLDERS[mode]}
            className="w-full resize-none bg-transparent px-5 md:px-6 pt-5 pb-2 text-[15px] md:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleGenerate();
            }}
          />

          <div className="flex flex-wrap items-center gap-2 px-4 md:px-5 pb-4 pt-2">
            <div className="flex items-center gap-1 bg-black/40 rounded-full p-1 border border-white/5">
              {MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setMode(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      active
                        ? "bg-white/10 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <select
              value={activeModel}
              onChange={(e) => setActiveModel(e.target.value)}
              className="h-8 rounded-full bg-black/40 border border-white/10 px-3 text-xs text-slate-200 focus:border-[#57f1ef] focus:outline-none"
              aria-label="Model"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="ml-auto flex items-center gap-1.5 h-9 px-5 rounded-full bg-[#57f1ef] text-[#090b11] text-sm font-bold hover:bg-[#57f1ef]/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ArrowUp className="w-4 h-4" />
              )}
              {isGenerating ? "Generating" : "Generate"}
            </button>
          </div>
        </div>

        {/* Output stage */}
        {result && (
          <div className="mt-6 rounded-2xl border border-white/10 bg-[#0e121d]/90 p-4">
            {result.kind === "video" && result.url && (
              <div className="flex flex-col items-center gap-2">
                <video
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  src={result.url}
                  className="w-full max-h-[420px] rounded-xl object-contain bg-black"
                />
                <span className="text-[11px] font-mono text-[#57f1ef] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {result.model}
                </span>
              </div>
            )}
            {result.kind === "image" && result.url && (
              <div className="flex flex-col items-center gap-2">
                <img
                  src={result.url}
                  alt="Generated image"
                  className="w-full max-h-[420px] rounded-xl object-contain bg-black"
                />
                <span className="text-[11px] font-mono text-[#57f1ef] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {result.model}
                </span>
              </div>
            )}
            {result.kind === "voice" && result.url && (
              <div className="flex flex-col items-center gap-3 py-4">
                <Volume2 className="w-8 h-8 text-[#c7a0ff]" />
                <audio controls autoPlay src={result.url} className="w-full max-w-md" />
                <span className="text-[11px] font-mono text-[#c7a0ff]">{result.model}</span>
              </div>
            )}
          </div>
        )}

        {/* Feed */}
        <div className="mt-14">
          <div className="flex items-end justify-between mb-5">
            <h2 className="font-serif text-xl md:text-2xl font-semibold text-white">
              Recent <span className="italic text-[#ffadd7]">creations</span>
            </h2>
            <button
              onClick={() => onNavigate("video-gen")}
              className="text-xs font-semibold text-[#57f1ef] hover:text-[#57f1ef]/80 flex items-center gap-1"
            >
              Open video studio <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
            {FEED.map((item) => (
              <figure
                key={item.id}
                className="group relative break-inside-avoid overflow-hidden rounded-2xl border border-white/10 bg-[#0e121d] cursor-pointer"
                onClick={() => onNavigate(item.studio)}
              >
                {item.kind === "video" ? (
                  <FeedVideo item={item} />
                ) : (
                  <img
                    src={item.src}
                    alt={item.prompt}
                    loading="lazy"
                    className="block w-full h-auto"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <figcaption className="absolute bottom-0 left-0 right-0 p-3 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all">
                  <p className="text-xs text-slate-200 line-clamp-2">{item.prompt}</p>
                  <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-[#57f1ef]">
                    {item.model}
                  </p>
                </figcaption>
                {item.kind === "video" && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                  </div>
                )}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Clapperboard className="w-4 h-4 text-white/70" />
                </div>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
