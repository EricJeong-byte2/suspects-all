import { describe, expect, it } from "vitest";
import { CASE_FILES, QUESTIONS_PER_SUSPECT, canStartCase, getCase } from "@/data/cases";

describe("case catalog and progression", () => {
  it.each(["case1", "case2", "case3", "case4", "case5"])("opens %s without any previous completion", (id) => {
    expect(canStartCase(id)).toBe(true);
  });
  it("rejects unknown cases", () => {
    expect(canStartCase("case999")).toBe(false);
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
  it("gives every suspect 8 questions with globally unique ids and a 7-question budget", () => {
    expect(QUESTIONS_PER_SUSPECT).toBe(7);
    const ids = CASE_FILES.flatMap((f) => f.suspects.flatMap((s) => s.questions.map((q) => q.id)));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ["case3", "case4", "case5"]) {
      const f = getCase(id);
      if (!f) throw new Error(`Missing case ${id}`);
      expect(f.suspects).toHaveLength(4);
      for (const s of f.suspects) expect(s.questions).toHaveLength(8);
    }
  });
});
