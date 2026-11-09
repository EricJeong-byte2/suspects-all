import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AnswerBlock } from "@/components/AnswerBlock";

describe("combined answer selection", () => {
  it("keeps original statement IDs when selecting a sentence within one answer", () => {
    const select = vi.fn();
    render(<AnswerBlock question={{ id: "p2", tier: 1, q: "확인할 방법?", a: [{ id: "p2-1", text: "기록이 있습니다." }, { id: "p2-2", text: "나가지 않았습니다." }] }} flagged={{}} excluded={[]} locked={false} busy={false} selected={null} onSelect={select} onExclude={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "나가지 않았습니다." }));
    expect(select).toHaveBeenCalledWith("p2-2");
  });
});