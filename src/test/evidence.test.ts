import { describe, it, expect } from "vitest";
import { discoveredInput, safeReview } from "@/lib/evidence";
import type { Clue } from "@/lib/game";

const clue: Clue = { statement_id: "p2-2", suspect_id: "p", level: 1, field: "alibi", struck: "회의실에 있었다", truth: "이동 기록이 확인됨" };
describe("evidence AI boundaries", () => {
  it("only passes selected already discovered clues, never client-invented IDs", () => {
    expect(discoveredInput([clue], ["p2-2", "secret"]).map((c) => c.id)).toEqual(["p2-2"]);
    expect(discoveredInput([clue], ["secret"])).toEqual([]);
  });
  it("rejects culprit identification", () => {
    expect(() => safeReview({ connections: [], gaps: [], cautions: ["범인은 박진우입니다"] }, ["p2-2"])).toThrow("unsafe_review");
  });
  it("rejects undiscovered evidence references", () => {
    expect(() => safeReview({ connections: [{ refs: ["secret"], explanation: "동선 확인" }], gaps: [], cautions: [] }, ["p2-2"])).toThrow("unknown_reference");
  });
  it("allows links between notebook hypotheses and known clues", () => {
    const review = { connections: [{ refs: ["메모", "p2-2"], explanation: "메모의 시각과 확인된 동선은 대조가 필요합니다." }], gaps: [], cautions: [] };
    expect(safeReview(review, ["p2-2"])).toEqual(review);
  });
});