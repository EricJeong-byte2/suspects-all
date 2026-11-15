import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import type { Question } from "@/data/case1";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** One answer = one selectable unit. Selection/exclusion use the question id; the server picks the statement. */
export function answerFlag(question: Question, flagged: Record<string, "hit" | "miss">): "hit" | "miss" | undefined {
  const marks = question.a.map((s) => flagged[s.id]).filter(Boolean);
  return marks.includes("hit") ? "hit" : marks[0];
}

export function AnswerBlock({ question, flagged, excluded, locked, busy, selected, onSelect, onExclude }: {
  question: Question; flagged: Record<string, "hit" | "miss">; excluded: string[];
  locked: boolean; busy: boolean; selected: string | null;
  onSelect: (id: string | null) => void; onExclude: (id: string) => void;
}) {
  const { lang: locale, tr } = useLocale();
  const id = question.id;
  const mark = answerFlag(question, flagged);
  const isExcluded = excluded.includes(id);
  const isSelected = selected === id;
  const text = question.a.map((s) => s.text).join(" ");
  return <div className="mt-1 min-w-0">
    <Button variant="ghost" disabled={busy || locked || !!mark} aria-pressed={isSelected} aria-label={text}
      onClick={() => onSelect(!isSelected && !isExcluded ? id : null)}
      className={cn("block h-auto w-full whitespace-normal rounded-sm border border-border px-3 py-2 text-left text-[15px] font-normal leading-7 text-ink hover:border-redpen hover:bg-postit hover:text-ink disabled:opacity-100",
        isSelected && "border-redpen bg-postit", isExcluded && "text-muted-foreground", mark === "miss" && "text-muted-foreground")}>
      <span className={cn(mark === "hit" && "strike-red")}>{text}</span>
      {mark === "hit" && <span className="ml-1 text-redpen">{tr("거짓!")}</span>}
      {mark === "miss" && <span className="ml-1 text-muted-foreground">✗</span>}
    </Button>
    {!mark && <div className="mt-1 flex justify-end">
      <Button variant="ghost" size="sm" disabled={busy || locked} aria-label={`${id} ${isExcluded ? tr("제외 해제") : tr("거짓 제외")}`} aria-pressed={isExcluded} className="text-xs text-muted-foreground" onClick={() => { onExclude(id); onSelect(null); }}>
        {isExcluded ? tr("제외 해제") : tr("거짓 제외")}
      </Button>
    </div>}
  </div>;
}
