import dictionary from "./private-english.server.json";

const translations: Record<string, string> = dictionary;
export function translationsForDiscovered(state: unknown) {
  const allowed: Record<string, string> = {};
  const visit = (value: unknown) => {
    if (typeof value === "string") {
      const translated = translations[value];
      if (translated) allowed[value] = translated;
    } else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  const visible = state as { clues?: unknown; result?: { line?: string; truth?: unknown; clues?: unknown } } | null;
  visit(visible?.clues);
  visit(visible?.result?.line);
  visit(visible?.result?.truth);
  visit(visible?.result?.clues);
  return allowed;
}