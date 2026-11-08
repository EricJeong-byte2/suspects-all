// Personal reasoning marks only; these never determine whether an answer is true.
export function toggleExclusion(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

export function canFlagAnswer(id: string, excluded: string[], flagged: Record<string, unknown>, locked: boolean): boolean {
  return !locked && !flagged[id] && !excluded.includes(id);
}