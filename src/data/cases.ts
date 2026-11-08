import { CASE1 } from "./case1";
import { CASE2 } from "./case2";

export type CaseFile = typeof CASE1;
export const CASE_FILES: CaseFile[] = [CASE1, CASE2];
export const getCase = (id: string) => CASE_FILES.find((item) => item.id === id);
export const canStartCase = (id: string, previousGrade?: string | null) =>
  id === "case1" || (id === "case2" && ["S", "A", "B"].includes(previousGrade ?? ""));