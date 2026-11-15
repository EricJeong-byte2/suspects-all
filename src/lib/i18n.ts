import { useEffect, useState } from "react";
import english from "@/data/english.json";

export type Lang = "ko" | "en";
const KEY = "lang";
const listeners = new Set<(l: Lang) => void>();
const dictionary: Record<string, string> = english;
const discovered: Record<string, string> = {};
let currentLang: Lang = "ko";
export const getLang = (): Lang => typeof window !== "undefined" && localStorage.getItem(KEY) === "en" ? "en" : currentLang;
export function addDiscoveredTranslations(values: Record<string, string>) { Object.assign(discovered, values); listeners.forEach((fn) => fn(getLang())); }
export function tr(text: string, ...values: unknown[]) {
  return translate(text, getLang(), ...values);
}
function translate(text: string, lang: Lang, ...values: unknown[]) {
  const translated = lang === "en" ? dictionary[text] ?? discovered[text] ?? text : text;
  return translated.replace(/\{(\d+)\}/g, (_, index: string) => String(values[Number(index)] ?? `{${index}}`));
}
export function localize<T>(value: T, lang: Lang): T {
  if (lang === "ko") return value;
  if (typeof value === "string") return (dictionary[value] ?? discovered[value] ?? value) as T;
  if (Array.isArray(value)) return value.map((item) => localize(item, lang)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, lang)])) as T;
  return value;
}

const DICT = {
  hq: { ko: "수사본부 · HOMICIDE DIVISION", en: "HEADQUARTERS · HOMICIDE DIVISION" },
  title: { ko: "누구든 범인이 될 수 있다", en: "Anyone Can Be the Culprit" },
  hall: { ko: "명예의 전당", en: "Hall of Fame" },
  detective: { ko: "형사", en: "Detective" },
  solved: { ko: "해결한 사건", en: "Cases Solved" },
  unlocked: { ko: "해금 사건", en: "Unlocked" },
  back: { ko: "← 수사본부", en: "← Headquarters" },
  authTag: { ko: "CONFIDENTIAL · 수사과", en: "CONFIDENTIAL · Investigation Dept." },
  authVerify: { ko: "형사 신분을 확인합니다.", en: "Verify your detective identity." },
  email: { ko: "이메일", en: "Email" },
  password: { ko: "비밀번호", en: "Password" },
  passwordConfirm: { ko: "비밀번호 확인", en: "Confirm Password" },
  enterHQ: { ko: "수사본부 입장", en: "Enter Headquarters" },
  register: { ko: "형사 등록", en: "Register as Detective" },
  firstTime: { ko: "처음이신가요? 형사 등록하기", en: "First time? Register as a detective" },
  alreadyRegistered: { ko: "이미 등록했나요? 로그인", en: "Already registered? Sign in" },
  guest: { ko: "게스트로 진행하기", en: "Continue as Guest" },
  guestEntering: { ko: "입장 중…", en: "Entering…" },
  guestNote: { ko: "게스트 기록은 현재 브라우저에서만 이어갈 수 있으며, 로그아웃하거나 브라우저 데이터를 삭제하면 다시 접근할 수 없습니다.", en: "Guest progress stays in this browser only; signing out or clearing browser data makes it inaccessible." },
  mailSent: { ko: "확인 메일을 보냈습니다. 메일의 링크를 누르면 수사본부로 들어올 수 있습니다.", en: "We sent a confirmation email. Click the link to enter headquarters." },
  backToLogin: { ko: "로그인으로", en: "Back to Sign in" },
} as const;

export function setLang(l: Lang) {
  currentLang = l;
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  window.dispatchEvent(new Event("noir-language-change"));
  listeners.forEach((fn) => fn(l));
}

export function useLang() {
  const [lang, set] = useState<Lang>("ko");
  const [, refresh] = useState(0);
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "ko") { currentLang = saved; set(saved); document.documentElement.lang = saved; }
    const sync = (value: Lang) => { set(value); refresh((revision) => revision + 1); };
    listeners.add(sync);
    return () => { listeners.delete(sync); };
  }, []);
  const t = (k: keyof typeof DICT) => DICT[k][lang];
  return { lang, setLang, t, tr: (text: string, ...values: unknown[]) => translate(text, lang, ...values) };
}
