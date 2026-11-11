import { describe, expect, it } from "vitest";
import { TUTORIAL, TUTORIAL_GUIDES, TUTORIAL_STEPS } from "@/data/tutorial";
import { CASE_FILES } from "@/data/cases";

describe("tutorial isolation and controls", () => {
  it("provides case zero without changing scored progression", () => {
    expect(TUTORIAL.id).toBe("case0");
    expect(CASE_FILES.map((file) => file.id)).toEqual(["case1", "case2", "case3", "case4", "case5"]);
  });
  it("provides pre-selection guidance for every tutorial control", () => {
    expect(Object.keys(TUTORIAL_GUIDES).sort()).toEqual(["answer", "exclude", "flag", "notes", "question", "record", "report", "sound", "submit", "suspect"]);
  });
  it("explains every control before it is pressed, in a fixed order", () => {
    expect(TUTORIAL_STEPS).toEqual(["record", "sound", "suspect", "question", "answer", "exclude", "flag", "notes", "report", "submit"]);
    expect([...TUTORIAL_STEPS].sort()).toEqual(Object.keys(TUTORIAL_GUIDES).sort());
    for (const key of TUTORIAL_STEPS) {
      expect(TUTORIAL_GUIDES[key].label.length).toBeGreaterThan(0);
      expect(TUTORIAL_GUIDES[key].cta.length).toBeGreaterThan(0);
    }
  });
});