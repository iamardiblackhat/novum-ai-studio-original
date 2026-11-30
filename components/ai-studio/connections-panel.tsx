"use client";
import { useEffect, useState } from "react";
import { studioJson } from "@/lib/agnes-client";
interface Connection { connected: boolean; hasKey?: boolean; models?: string[] | Record<string, string>; error?: string }
export function ConnectionsPanel() {
  const [data, setData] = useState<Record<string, Connection>>({}); const [error, setError] = useState("");
  async function refresh() { setError(""); try { setData(await fetch("/api/connections", { cache: "no-store" }).then(studioJson)); } catch (e) { setError(e instanceof Error ? e.message : "Connection check failed."); } }
  useEffect(() => { void refresh(); }, []);
  return <section className="h-full overflow-y-auto p-6 space-y-5" aria-labelledby="connections-title"><h1 id="connections-title" className="text-2xl">Connections</h1><button className="rounded border p-2" onClick={refresh}>Check connections</button>{error && <p role="alert">{error}</p>}<ul className="space-y-4" aria-live="polite">{Object.entries(data).map(([id, state]) => <li key={id} className="border rounded p-4"><h2>{id}: {state.connected ? "Connected" : "Unavailable"}</h2>{state.hasKey !== undefined && <p>Agnes key: {state.hasKey ? "configured" : "missing"}</p>}{state.models && <p>{Array.isArray(state.models) ? state.models.join(", ") || "No models loaded" : Object.entries(state.models).map(([k,v]) => `${k}: ${v}`).join(" · ")}</p>}{state.error && <p>{state.error}</p>}</li>)}</ul><p>Connected means the service answered this check. Successful generation still requires a provider response and an output file.</p></section>;
}
export function UnconnectedFeature({ name, reason }: { name: string; reason: string }) {
  return <section className="p-6 space-y-4" aria-labelledby="feature-title"><h1 id="feature-title" className="text-2xl">{name}</h1><p role="status">Not connected</p><p>{reason}</p><p>No work has been submitted or completed by this screen.</p></section>;
}
