import { tr, useLang as useLocale, localize } from "@/lib/i18n";
import type { Suspect } from "@/data/case1";
import type { Clue } from "@/lib/game";
import { statementEntries } from "@/lib/statement";
import { cn } from "@/lib/utils";

export function SuspectStatement({ suspect, clues }: { suspect: Suspect; clues: Clue[] }) {
  const { lang: locale, tr } = useLocale();
  return (
    <article className="paper p-4" aria-label={tr("{0} 조서", suspect.name)}>
      <h2 className="font-type text-lg">{suspect.name} {tr("조서")}</h2>
      <dl className="mt-3 divide-y divide-border">
        {localize(statementEntries(suspect, clues), locale).map(({ field, label, original, corrections }) => (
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