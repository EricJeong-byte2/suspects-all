import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getLang, tr } from "./i18n";
import englishVoiceUrls from "@/data/english-voice-urls.json";

const KEY = "noir-sound";
const EVT = "noir-sound-change";

export function isSoundOn() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY) !== "off";
}

export function setSoundOn(on: boolean) {
  window.localStorage.setItem(KEY, on ? "on" : "off");
  window.dispatchEvent(new Event(EVT));
  if (!on) stopVoice();
}

export function useSound() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(isSoundOn());
    sync();
    window.addEventListener(EVT, sync);
    return () => window.removeEventListener(EVT, sync);
  }, []);
  return [on, setSoundOn] as const;
}

let ctx: AudioContext | null = null;
/** Short typewriter-like click when a question is chosen. */
export function playClick() {
  if (!isSoundOn()) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    for (const [i, f] of [[0, 1800], [0.07, 1200]] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.12, t + i);
      g.gain.exponentialRampToValueAtTime(0.001, t + i + 0.06);
      o.connect(g).connect(ctx.destination);
      o.start(t + i);
      o.stop(t + i + 0.07);
    }
  } catch { /* audio unsupported */ }
}

let current: HTMLAudioElement | null = null;
let playbackVersion = 0;
export function stopVoice() {
  playbackVersion++;
  current?.pause();
  current = null;
}

/** Plays the suspect's spoken answer. Resolves once playback starts (or fails). */
const blobCache = new Map<string, string>();

async function playUrl(url: string) {
  if (!isSoundOn()) return;
  const audio = new Audio(url);
  current = audio;
  await audio.play().catch(() => undefined);
}

/** Pre-recorded answers ship as static files, so playback starts almost instantly. */
export async function playVoice(target: string | { caseId: string }, caseId?: string): Promise<void> {
  const lang = getLang();
  const englishUrls: Record<string, string> = englishVoiceUrls;
  if (typeof target === "string" && caseId) {
    if (!isSoundOn()) return;
    stopVoice();
    const version = playbackVersion;
    const key = lang === "en" ? englishUrls[`${caseId}/${target}`] : `/voice/${caseId}/${target}.mp3`;
    if (!key && caseId === "case0") return;
    if (key) {
    const cached = blobCache.get(key);
    if (cached) return playUrl(cached);
    const res = await fetch(key).catch(() => null);
    if (res?.ok) {
      const url = URL.createObjectURL(await res.blob());
      blobCache.set(key, url);
      if (version !== playbackVersion || lang !== getLang()) return;
      return playUrl(url);
    }
    }
  }
  const payload = typeof target === "string" ? { questionId: target, caseId, lang } : { resultCase: target.caseId, lang };
  if (!isSoundOn()) return;
  stopVoice();
  const version = playbackVersion;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  const res = await fetch("/api/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let msg = tr("목소리를 불러오지 못했습니다.");
    try { msg = (await res.json()).message ?? msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  const url = URL.createObjectURL(await res.blob());
  if (!isSoundOn() || version !== playbackVersion || lang !== getLang()) { URL.revokeObjectURL(url); return; }
  const audio = new Audio(url);
  current = audio;
  audio.onended = () => URL.revokeObjectURL(url);
  await audio.play().catch(() => undefined);
}
