import { describe, expect, it } from "vitest";
import { CASE1 } from "@/data/case1";
import type { Clue } from "@/lib/game";
import { statementEntries } from "@/lib/statement";

describe("Confirmed clues in suspect statements", () => {
  it("updates the matching field of the selected suspect only", () => {
    const suspect = CASE1.suspects.find((item) => item.id === "p");
    if (!suspect) throw new Error("Missing public suspect");
    const clue: Clue = { statement_id: "test-confirmed", suspect_id: "p", level: 1, field: "alibi", struck: "initial statement", truth: "확인된 이동 기록" };
    const before = statementEntries(suspect, []);
    const after = statementEntries(suspect, [clue, { ...clue, statement_id: "other-suspect", suspect_id: "l", field: "motive" }]);
    expect(before.find((item) => item.field === "alibi")?.corrections).toEqual([]);
    expect(after.find((item) => item.field === "alibi")?.corrections.map((item) => item.truth)).toEqual(["확인된 이동 기록"]);
    expect(after.find((item) => item.field === "motive")?.corrections).toEqual([]);
    expect(after.find((item) => item.field === "evidence")?.original).toBe("소지품 특이사항 없음");
  });
});