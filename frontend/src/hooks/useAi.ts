import { useEffect, useState } from 'react';
import { aiApi, type AiStatus } from '../api';

let cached: Promise<AiStatus | null> | null = null;

/** Whether the AI helpers are on and ready (local, or a cloud provider the person opted in to). Asked once per page load; Settings refreshes it. */
export function useAiReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!cached) cached = aiApi.status().catch(() => null);
    let live = true;
    cached.then((s) => live && setReady(!!s?.ready));
    const refresh = () => {
      cached = aiApi.status().catch(() => null);
      cached.then((s) => live && setReady(!!s?.ready));
    };
    window.addEventListener('ai-changed', refresh);
    return () => {
      live = false;
      window.removeEventListener('ai-changed', refresh);
    };
  }, []);
  return ready;
}

export function aiChanged() {
  cached = null;
  window.dispatchEvent(new Event('ai-changed'));
}
