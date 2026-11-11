import { CASE1 } from "./case1";
import { CASE2 } from "./case2";
import { CASE3 } from "./case3";
import { CASE4 } from "./case4";
import { CASE5 } from "./case5";

export type CaseFile = typeof CASE1;
export const CASE_FILES: CaseFile[] = [CASE1, CASE2, CASE3, CASE4, CASE5];
export const QUESTIONS_PER_SUSPECT = 7;
// Per-case difficulty label; null until it is decided.
export const CASE_DIFFICULTY: Record<string, string | null> = { case1: null, case2: null, case3: null, case4: null, case5: null };
export const getCase = (id: string) => CASE_FILES.find((item) => item.id === id);
export const previousCaseId = (id: string) => {
  const i = CASE_FILES.findIndex((item) => item.id === id);
  return i > 0 ? (CASE_FILES[i - 1]?.id ?? null) : null;
};
// Mirrors start_case: the first case is always open, every later case needs B or better on the previous one.
export const canStartCase = (id: string, previousGrade?: string | null) => {
  const i = CASE_FILES.findIndex((item) => item.id === id);
  if (i < 0) return false;
  return i === 0 || ["S", "A", "B"].includes(previousGrade ?? "");
};
