import { describe, expect, it } from "vitest";
import { canFlagAnswer, toggleExclusion } from "@/lib/answer-exclusions";

describe("Reversible personal answer exclusions", () => {
  it("prevents selecting an excluded answer as a lie", () => {
    expect(canFlagAnswer("p1-1", toggleExclusion([], "p1-1"), {}, false)).toBe(false);
  });
  it("allows selecting the answer again after restoring it", () => {
    expect(canFlagAnswer("p1-1", toggleExclusion(["p1-1"], "p1-1"), {}, false)).toBe(true);
  });
  it("can be changed while interrogation is locked without modifying official flags", () => {
    const flagged = { "p2-2": "hit" };
    expect(toggleExclusion(["p1-1"], "p1-1")).toEqual([]);
    expect(canFlagAnswer("p2-2", [], flagged, false)).toBe(false);
    expect(canFlagAnswer("p1-1", [], flagged, true)).toBe(false);
    expect(flagged).toEqual({ "p2-2": "hit" });
  });
});