import { describe, expect, it } from "vitest";
import { TUTORIAL, TUTORIAL_GUIDES } from "@/data/tutorial";
import { CASE_FILES } from "@/data/cases";

describe("tutorial isolation and controls", () => {
  it("provides case zero without changing scored progression", () => {
    expect(TUTORIAL.id).toBe("case0");
    expect(CASE_FILES.map((file) => file.id)).toEqual(["case1", "case2"]);
  });
  it("provides pre-selection guidance for every tutorial control", () => {
    expect(Object.keys(TUTORIAL_GUIDES).sort()).toEqual(["answer", "exclude", "flag", "notes", "question", "record", "report", "sound", "submit", "suspect"]);
  });
});