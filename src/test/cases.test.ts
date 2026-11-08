import { describe, expect, it } from "vitest";
import { CASE_FILES, canStartCase, getCase } from "@/data/cases";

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