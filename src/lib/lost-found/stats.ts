// Numbers for the Stats tab, worked out from the posts already on the board (open + returned).
// Pure functions so they can be tested without a browser.

const DAY = 86_400_000;

export type StatItem = {
  kind: "lost" | "found";
  status: string;
  category: string;
  location: string;
  kept_at: string | null;
  created_at: string;
  resolved_at: string | null;
};

export type SplitRow = { label: string; lost: number; found: number; total: number };
export type RateRow = { label: string; returned: number; total: number; rate: number };
export type CountRow = { label: string; count: number };
export type Week = { start: Date; lost: number; found: number };

export type BoardStats = {
  total: number;
  openLost: number;
  openFound: number;
  returned: number;
  /** Share of all posts that are marked returned, 0–1 (null with no posts). */
  returnRate: number | null;
  returnedLast30: number;
  /** Median time from posting to "returned", in hours (null when nothing is returned yet). */
  medianHoursToReturn: number | null;
  postedLast7: number;
  postedPrev7: number;
  /** Found items still open after 14+ days: worth a nudge or a trip to the security office. */
  foundWaiting14: number;
  weeks: Week[];
  categories: SplitRow[];
  locations: SplitRow[];
  returnByCategory: RateRow[];
  keptAt: CountRow[];
};

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function split(items: StatItem[], key: (i: StatItem) => string, top: number): SplitRow[] {
  const m = new Map<string, SplitRow>();
  for (const i of items) {
    const k = key(i);
    const r = m.get(k) ?? { label: k, lost: 0, found: 0, total: 0 };
    r[i.kind] += 1;
    r.total += 1;
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label)).slice(0, top);
}

/** Start of the local day `t` falls in. */
function dayStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function boardStats(items: StatItem[], now: number = Date.now(), weeks = 8): BoardStats {
  const t = (s: string) => new Date(s).getTime();
  const open = items.filter((i) => i.status === "open");
  const returned = items.filter((i) => i.status === "returned");

  const hours = returned
    .filter((i) => i.resolved_at)
    .map((i) => Math.max(0, (t(i.resolved_at!) - t(i.created_at)) / 3_600_000));

  // Rolling 7-day buckets ending today (oldest first), so "this week" always means the last 7 days.
  const today = dayStart(now);
  const firstStart = today - (weeks * 7 - 1) * DAY;
  const wk: Week[] = Array.from({ length: weeks }, (_, n) => ({ start: new Date(firstStart + n * 7 * DAY), lost: 0, found: 0 }));
  for (const i of items) {
    const idx = Math.floor((dayStart(t(i.created_at)) - firstStart) / (7 * DAY));
    if (idx >= 0 && idx < weeks) wk[idx][i.kind] += 1;
  }

  const byCat = new Map<string, RateRow>();
  for (const i of items) {
    const r = byCat.get(i.category) ?? { label: i.category, returned: 0, total: 0, rate: 0 };
    r.total += 1;
    if (i.status === "returned") r.returned += 1;
    byCat.set(i.category, r);
  }
  const returnByCategory = [...byCat.values()]
    .filter((r) => r.total >= 2) // one post says nothing about a rate
    .map((r) => ({ ...r, rate: r.returned / r.total }))
    .sort((a, b) => b.rate - a.rate || b.total - a.total || a.label.localeCompare(b.label))
    .slice(0, 8);

  const kept = new Map<string, number>();
  for (const i of open) if (i.kind === "found") kept.set(i.kept_at ?? "Not given", (kept.get(i.kept_at ?? "Not given") ?? 0) + 1);

  const ago = (s: string) => now - t(s);
  return {
    total: items.length,
    openLost: open.filter((i) => i.kind === "lost").length,
    openFound: open.filter((i) => i.kind === "found").length,
    returned: returned.length,
    returnRate: items.length ? returned.length / items.length : null,
    returnedLast30: returned.filter((i) => i.resolved_at && ago(i.resolved_at) <= 30 * DAY).length,
    medianHoursToReturn: median(hours),
    postedLast7: items.filter((i) => ago(i.created_at) < 7 * DAY).length,
    postedPrev7: items.filter((i) => ago(i.created_at) >= 7 * DAY && ago(i.created_at) < 14 * DAY).length,
    foundWaiting14: open.filter((i) => i.kind === "found" && ago(i.created_at) >= 14 * DAY).length,
    weeks: wk,
    categories: split(items, (i) => i.category, 8),
    locations: split(items, (i) => i.location, 8),
    returnByCategory,
    keptAt: [...kept.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
  };
}

/** "5 h", "1.5 days", "12 days" */
export function fmtDuration(hours: number | null): string {
  if (hours == null) return "–";
  if (hours < 24) return Math.max(1, Math.round(hours)) + " h";
  const d = hours / 24;
  return (d < 10 ? Math.round(d * 10) / 10 : Math.round(d)) + (d === 1 ? " day" : " days");
}

export function pct(x: number | null): string {
  return x == null ? "–" : Math.round(x * 100) + "%";
}
