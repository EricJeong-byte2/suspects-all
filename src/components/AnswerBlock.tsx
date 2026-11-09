import { useState } from "react";
import type { Question } from "@/data/case1";
import { Button } from "@/components/ui/button";
import { canFlagAnswer } from "@/lib/answer-exclusions";
import { cn } from "@/lib/utils";

export function AnswerBlock({ question, flagged, excluded, locked, busy, selected, onSelect, onExclude }: {
  question: Question; flagged: Record<string, "hit" | "miss">; excluded: string[];
  locked: boolean; busy: boolean; selected: string | null;
  onSelect: (id: string | null) => void; onExclude: (id: string) => void;
}) {
  const [focused, setFocused] = useState<string | null>(null);
  const sentence = question.a.find((item) => item.id === focused);
  return <div className="mt-1 min-w-0">
    <div className="rounded-sm border border-border px-3 py-2 text-[15px] leading-7" aria-label="답변">
      {question.a.map((item, index) => <span key={item.id}>
        {index > 0 && " "}
        <Button variant="ghost" disabled={busy || locked || !!flagged[item.id]}
          aria-pressed={selected === item.id} aria-label={item.text}
          onClick={() => { setFocused(item.id); onSelect(canFlagAnswer(item.id, excluded, flagged, locked) && selected !== item.id ? item.id : null); }}
          className={cn("inline h-auto whitespace-normal rounded-none px-0.5 py-0 text-left font-normal leading-7 text-ink hover:bg-postit hover:text-ink disabled:opacity-100", selected === item.id && "bg-postit outline outline-1 outline-redpen", excluded.includes(item.id) && "text-muted-foreground", flagged[item.id] === "hit" && "strike-red", flagged[item.id] === "miss" && "text-muted-foreground")}>
          {item.text}
        </Button>
        {flagged[item.id] === "hit" && <span className="ml-1 text-redpen">거짓!</span>}
        {flagged[item.id] === "miss" && <span className="ml-1 text-muted-foreground">✗</span>}
      </span>)}
    </div>
    {sentence && !flagged[sentence.id] && <div className="mt-1 flex justify-end">
      <Button variant="ghost" size="sm" disabled={busy} aria-label={`${sentence.id} ${excluded.includes(sentence.id) ? "제외 해제" : "거짓 제외"}`} aria-pressed={excluded.includes(sentence.id)} className="text-xs text-muted-foreground" onClick={() => { onExclude(sentence.id); onSelect(null); }}>
        {excluded.includes(sentence.id) ? "제외 해제" : "거짓 제외"}
      </Button>
    </div>}
  </div>;
}