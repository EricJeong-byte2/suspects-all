import type { Suspect } from "@/data/case1";
import type { Clue } from "@/lib/game";
import { statementEntries } from "@/lib/statement";
import { cn } from "@/lib/utils";

export function SuspectStatement({ suspect, clues }: { suspect: Suspect; clues: Clue[] }) {
  return (
    <article className="paper p-4" aria-label={`${suspect.name} 조서`}>
      <h2 className="font-type text-lg">{suspect.name} 조서</h2>
      <p className="mt-1 text-xs text-muted-foreground">{suspect.age}세 · {suspect.job}</p>
      <p className="mt-1 text-xs text-muted-foreground">{suspect.relation}</p>
      <dl className="mt-3 divide-y divide-border">
        {statementEntries(suspect, clues).map(({ field, label, original, corrections }) => (
          <div key={field} className="py-2">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className={cn("mt-1 text-sm leading-6", corrections.length > 0 && "strike-red text-muted-foreground")}>{original}</dd>
            {corrections.map((clue) => (
              <dd key={clue.statement_id} className="mt-1 text-sm leading-6 text-redpen">{clue.truth}</dd>
            ))}
          </div>
        ))}
      </dl>
    </article>
  );
}