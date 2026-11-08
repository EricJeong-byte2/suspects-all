import { supabase } from "@/integrations/supabase/client";

export type Clue = {
  statement_id: string;
  suspect_id: string;
  level: number;
  field: "alibi" | "motive" | "evidence";
  struck: string;
  truth: string;
};

export type GameResult = {
  success: boolean;
  culprit_correct?: boolean;
  grade: "S" | "A" | "B" | "C" | "F";
  state: "A" | "B" | "C";
  line: string;
  suspect_id: string;
  final: number;
  scores: Record<string, number>;
  gates: { g1: boolean; g2: boolean; g3: boolean };
  rate: number;
  questions_left: number;
  remaining: number;
  grace: boolean;
  elapsed: number;
  truth: { motive: string; weapon: string; method: string };
  answers: { motive: string; weapon: string; method: string };
  clues: Clue[];
};

export type CaseState = {
  case_id: string;
  status: "in_progress" | "completed" | "failed";
  difficulty: "easy" | "normal" | "hard";
  rate: number;
  questions_left: Record<string, number>;
  asked: string[];
  flagged: Record<string, "hit" | "miss">;
  clues: Clue[];
  notes: string;
  remaining: number;
  result: GameResult | null;
  best_score: number | null;
  best_grade: string | null;
};

const ERR: Record<string, string> = {
  case_locked: "사건 #1에서 B등급 이상을 달성해야 열립니다.",
  time_up: "수사 시간이 종료되어 심문할 수 없습니다.",
  already_asked: "이미 사용한 질문입니다.",
  no_questions_left: "이 용의자에게 남은 질문이 없습니다.",
  locked_question: "아직 잠긴 질문입니다. 거짓말을 먼저 밝혀내세요.",
  already_flagged: "이미 지목한 문장입니다.",
  invalid_name: "이름은 공백·특수문자 없이 한글/영문 2~8자여야 합니다.",
  already_named: "이미 형사 이름이 발급되었습니다.",
  culprit_required: "범인을 지목해야 합니다.",
  no_active_case: "진행 중인 사건이 없습니다.",
};

export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k] ?? m;
  return "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data as T;
}

export const api = {
  claimName: (name: string) => rpc<{ name: string; tag: number }>("claim_detective_name", { p_name: name }),
  start: (c: string, d: string) => rpc<CaseState>("start_case", { p_case: c, p_difficulty: d }),
  state: (c: string) => rpc<CaseState | null>("get_case_state", { p_case: c }),
  save: (c: string, notes: string | null, time: number | null) =>
    rpc<CaseState>("save_progress", { p_case: c, p_notes: notes, p_time_left: time }),
  ask: (c: string, q: string) => rpc<CaseState>("ask_question", { p_case: c, p_question: q }),
  flag: (c: string, sid: string) =>
    rpc<{ hit: boolean; delta: number; clue: Clue | null; state: CaseState }>("flag_statement", { p_case: c, p_statement: sid }),
  submit: (c: string, s: string, motive: string, weapon: string, method: string) =>
    rpc<GameResult>("submit_report", { p_case: c, p_suspect: s, p_motive: motive, p_weapon: weapon, p_method: method }),
  leaderboard: (c: string) =>
    rpc<{ rank: number; name: string; tag: number; grade: string; score: number; elapsed_seconds: number; is_me: boolean }[]>(
      "get_leaderboard",
      { p_case: c },
    ),
};

export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export const DIFF_LABEL = { easy: "쉬움", normal: "보통", hard: "어려움" } as const;
