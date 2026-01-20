// web/src/api/preflopApi.ts
import type { PreflopRep, PreflopSubmitIn, ScenarioType } from "./preflopTypes";

const API_BASE =
  (import.meta as any).env?.VITE_API_BASE?.toString() || "http://localhost:8000";

function joinUrl(base: string, path: string) {
  if (base.endsWith("/") && path.startsWith("/")) return base + path.slice(1);
  if (!base.endsWith("/") && !path.startsWith("/")) return base + "/" + path;
  return base + path;
}

async function parseJsonOrThrow(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`API returned non-JSON response (${res.status})`);
  }
}

async function throwIfNotOk(res: Response) {
  if (res.ok) return;
  const data = await parseJsonOrThrow(res);
  const detail =
    (data && (data.detail || data.message || JSON.stringify(data))) || "";
  throw new Error(`API error ${res.status}${detail ? `: ${detail}` : ""}`);
}

export async function fetchNextRep(
  forceNew: boolean = true,
  scenarioType?: ScenarioType
): Promise<PreflopRep> {
  const params = new URLSearchParams();
  params.set("force_new", forceNew ? "true" : "false");
  if (scenarioType) params.set("scenario_type", scenarioType);

  const url = joinUrl(API_BASE, `/preflop/next?${params.toString()}`);

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  await throwIfNotOk(res);
  return (await res.json()) as PreflopRep;
}

export async function submitRep(payload: PreflopSubmitIn): Promise<PreflopRep> {
  const url = joinUrl(API_BASE, "/preflop/submit");
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  await throwIfNotOk(res);
  return (await res.json()) as PreflopRep;
}
