// Matching algorithm, ported exactly from the prototype (SPEC §6).

export type Matchable = {
  id: string;
  kind: "lost" | "found";
  status: string;
  title: string;
  description: string | null;
  category: string;
  location: string;
  event_date: string; // YYYY-MM-DD
};

export const STOPWORDS = new Set([
  "the", "and", "with", "near", "from", "was", "has", "have", "for", "its", "this", "that",
  "lost", "found", "left", "one", "my", "our", "your", "black", "white",
]);

const DAY = 86_400_000;

/** Lowercase alphanumeric tokens longer than 2 chars, minus stopwords. */
export function keywords(text: string | null | undefined): Set<string> {
  return new Set(
    String(text ?? "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  );
}

function dateMs(d: string): number {
  return new Date(d + "T00:00:00Z").getTime();
}

/** Score candidate `c` against item `x`. */
export function matchScore(x: Matchable, c: Matchable): number {
  let score = 0;
  if (c.category === x.category) score += 3;
  if (c.location === x.location) score += 2;
  const xw = keywords(x.title + " " + (x.description ?? ""));
  const cw = keywords(c.title + " " + (c.description ?? ""));
  for (const w of xw) if (cw.has(w)) score += 1;
  if (x.event_date && c.event_date && Math.abs(dateMs(c.event_date) - dateMs(x.event_date)) <= 7 * DAY) score += 1;
  return score;
}

export const MATCH_THRESHOLD = 4;
export const MATCH_LIMIT = 4;

/** Open items of the opposite kind scoring ≥ 4, best first, top 4. */
export function matchesFor<T extends Matchable>(x: T, all: T[]): { item: T; score: number }[] {
  const other = x.kind === "lost" ? "found" : "lost";
  return all
    .filter((c) => c.kind === other && c.status === "open" && c.id !== x.id)
    .map((c) => ({ item: c, score: matchScore(x, c) }))
    .filter((m) => m.score >= MATCH_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, MATCH_LIMIT);
}
