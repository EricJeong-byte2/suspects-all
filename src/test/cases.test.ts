import { describe, expect, it } from "vitest";
import { CASE_FILES, QUESTIONS_PER_SUSPECT, canStartCase, getCase, previousCaseId } from "@/data/cases";

describe("case catalog and progression", () => {
  it("opens case2 for B or better, but not C or failure", () => {
    for (const grade of ["S", "A", "B"]) expect(canStartCase("case2", grade)).toBe(true);
    for (const grade of ["C", "F", null]) expect(canStartCase("case2", grade)).toBe(false);
    expect(canStartCase("case1", null)).toBe(true);
  });
  it("provides a separate playable bar investigation with 32 questions", () => {
    const file = getCase("case2");
    expect(file?.place).toContain("바");
    expect(file?.suspects).toHaveLength(4);
    expect(file?.suspects.flatMap((s) => s.questions)).toHaveLength(32);
    const ids = CASE_FILES.flatMap((f) => f.suspects.flatMap((s) => s.questions.map((q) => q.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
describe("cases 3-5", () => {
  it("chains unlocks: each case needs B or better on the previous one", () => {
    expect(previousCaseId("case5")).toBe("case4");
    expect(canStartCase("case3", "B")).toBe(true);
    expect(canStartCase("case4", "C")).toBe(false);
  });
  it("gives every suspect 8 questions with globally unique ids and a 7-question budget", () => {
    expect(QUESTIONS_PER_SUSPECT).toBe(7);
    const ids = CASE_FILES.flatMap((f) => f.suspects.flatMap((s) => s.questions.map((q) => q.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ["case3", "case4", "case5"]) {
      const f = getCase(id)!;
      expect(f.suspects).toHaveLength(4);
      for (const s of f.suspects) expect(s.questions).toHaveLength(8);
    }
  });
});
