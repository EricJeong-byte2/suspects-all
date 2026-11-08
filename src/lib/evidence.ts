import { z } from "zod";
import type { Clue } from "./game";

export const reviewSchema = z.object({
  connections: z.array(z.object({ refs: z.array(z.string()), explanation: z.string() })),
  gaps: z.array(z.object({ refs: z.array(z.string()), question: z.string() })),
  cautions: z.array(z.string()),
});
export type EvidenceReview = z.infer<typeof reviewSchema>;

export function discoveredInput(clues: Clue[], selected: string[]) {
  const ids = new Set(selected);
  return clues.filter((c) => ids.has(c.statement_id)).map((c) => ({
    id: c.statement_id, suspect: c.suspect_id, field: c.field,
    statement: c.struck, finding: c.truth,
  }));
}

// Narrative fields cannot contain a verdict, suspect name, ranking or a new clue reference.
export function safeReview(value: unknown, allowed: string[]): EvidenceReview {
  const parsed = reviewSchema.parse(value);
  const refs = new Set(["메모", ...allowed]);
  const text = [...parsed.connections.map((c) => c.explanation), ...parsed.gaps.map((g) => g.question), ...parsed.cautions].join(" ");
  if (/범인|진범|범행자|살인자|유력|가장\s*의심|체포|검거|박진우|이소연|최민호|정재훈/.test(text)) throw new Error("unsafe_review");
  if ([...parsed.connections, ...parsed.gaps].some((c) => c.refs.some((id) => !refs.has(id)))) throw new Error("unknown_reference");
  return parsed;
}