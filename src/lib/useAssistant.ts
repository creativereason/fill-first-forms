import { useEffect, useState } from "react";
import type { AssistReply, AssistRequest } from "./assist";

export interface Assistant {
  provider: string;
}

let status: Promise<Assistant | null> | undefined;

/** Null when there's no key, or no server at all (a plain static host). */
function check() {
  return (status ??= fetch("api/assist")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.enabled ? { provider: String(d.provider) } : null))
    .catch(() => null));
}

export function useAssistant() {
  const [assistant, setAssistant] = useState<Assistant | null>(null);
  useEffect(() => {
    let live = true;
    void check().then((a) => live && setAssistant(a));
    return () => {
      live = false;
    };
  }, []);
  return assistant;
}

export async function askAssistant(body: AssistRequest, signal: AbortSignal): Promise<AssistReply> {
  const response = await fetch("api/assist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "The assistant didn’t answer.");
  return data;
}
