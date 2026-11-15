import { useEffect, useState } from "react";

export type Lang = "ko" | "en";
const KEY = "lang";
const listeners = new Set<(l: Lang) => void>();

const DICT = {
  hq: { ko: "수사본부 · HOMICIDE DIVISION", en: "HEADQUARTERS · HOMICIDE DIVISION" },
  title: { ko: "누구든 범인이 될 수 있다", en: "Anyone Can Be the Culprit" },
  hall: { ko: "명예의 전당", en: "Hall of Fame" },
  detective: { ko: "형사", en: "Detective" },
  solved: { ko: "해결한 사건", en: "Cases Solved" },
  unlocked: { ko: "해금 사건", en: "Unlocked" },
  back: { ko: "← 수사본부", en: "← Headquarters" },
} as const;

export function setLang(l: Lang) {
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  listeners.forEach((fn) => fn(l));
}

export function useLang() {
  const [lang, set] = useState<Lang>("ko");
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "ko") { set(saved); document.documentElement.lang = saved; }
    listeners.add(set);
    return () => { listeners.delete(set); };
  }, []);
  const t = (k: keyof typeof DICT) => DICT[k][lang];
  return { lang, setLang, t };
}
