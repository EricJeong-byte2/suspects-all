import type { Suspect } from "@/data/case1";
import type { Clue } from "@/lib/game";

const FIELDS = [
  { field: "alibi", label: "알리바이" },
  { field: "motive", label: "피해자와의 관계" },
  { field: "evidence", label: "소지품·물증" },
] as const;

export function statementEntries(suspect: Suspect, clues: Clue[]) {
  return FIELDS.map(({ field, label }) => ({
    field,
    label,
    original: suspect.record[field],
    corrections: clues.filter((clue) => clue.suspect_id === suspect.id && clue.field === field),
  }));
}