import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerBlock } from "@/components/AnswerBlock";

const q = { id: "p2", tier: 1 as const, q: "확인할 방법?", a: [{ id: "p2-1", text: "기록이 있습니다." }, { id: "p2-2", text: "나가지 않았습니다." }] };

describe("combined answer selection", () => {
  it("selects the whole answer as one unit by question id", () => {
    const select = vi.fn();
    render(<AnswerBlock question={q} flagged={{}} excluded={[]} locked={false} busy={false} selected={null} onSelect={select} onExclude={vi.fn()} />);
    expect(screen.getAllByRole("button", { pressed: false }).length).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "기록이 있습니다. 나가지 않았습니다." }));
    expect(select).toHaveBeenCalledWith("p2");
  });
  it("marks the whole answer as a lie when any sentence was hit", () => {
    render(<AnswerBlock question={q} flagged={{ "p2-2": "hit" }} excluded={[]} locked={false} busy={false} selected={null} onSelect={vi.fn()} onExclude={vi.fn()} />);
    expect(screen.getByText("거짓!")).toBeTruthy();
  });
});
