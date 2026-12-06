import { describe, expect, it } from "vitest";
import { boardStats, fmtDuration, pct, type StatItem } from "@/lib/lost-found/stats";

const NOW = new Date(2026, 11, 6, 12, 0, 0).getTime(); // 6 Dec 2026, noon local
const daysAgo = (d: number, h = 0) => new Date(NOW - d * 86_400_000 - h * 3_600_000).toISOString();

function item(over: Partial<StatItem>): StatItem {
  return { kind: "lost", status: "open", category: "Phone", location: "Library", kept_at: null, created_at: daysAgo(1), resolved_at: null, ...over };
}

describe("board stats", () => {
  const items: StatItem[] = [
    item({ kind: "lost", created_at: daysAgo(1) }),
    item({ kind: "lost", category: "Keys", created_at: daysAgo(3) }),
    item({ kind: "found", kept_at: "Library desk", created_at: daysAgo(2) }),
    item({ kind: "found", kept_at: "With me", category: "Keys", location: "Hostel", created_at: daysAgo(20) }),
    item({ kind: "found", status: "returned", created_at: daysAgo(10), resolved_at: daysAgo(8) }), // 48 h
    item({ kind: "lost", status: "returned", category: "Keys", created_at: daysAgo(40), resolved_at: daysAgo(39, 18) }), // 6 h
    item({ kind: "lost", status: "returned", location: "Hostel", created_at: daysAgo(5), resolved_at: daysAgo(4) }), // 24 h
  ];
  const s = boardStats(items, NOW);

  it("counts open, returned and the return rate", () => {
    expect([s.total, s.openLost, s.openFound, s.returned]).toEqual([7, 2, 2, 3]);
    expect(s.returnRate).toBeCloseTo(3 / 7);
    expect(s.returnedLast30).toBe(2);
  });

  it("takes the median time to return", () => {
    expect(s.medianHoursToReturn).toBe(24);
  });

  it("compares this week with last week", () => {
    expect(s.postedLast7).toBe(4);
    expect(s.postedPrev7).toBe(1);
  });

  it("flags found items waiting 14+ days", () => {
    expect(s.foundWaiting14).toBe(1);
  });

  it("buckets posts into the last 8 weeks, oldest first", () => {
    expect(s.weeks).toHaveLength(8);
    const last = s.weeks[7];
    expect([last.lost, last.found]).toEqual([3, 1]); // created 1, 3, 5 days ago (lost) and 2 days ago (found)
    expect(s.weeks.reduce((n, w) => n + w.lost + w.found, 0)).toBe(7); // 8 weeks = 56 days, so all 7 posts count
  });

  it("splits categories and locations by lost / found, biggest first", () => {
    expect(s.categories[0]).toEqual({ label: "Phone", lost: 2, found: 2, total: 4 });
    expect(s.categories[1]).toEqual({ label: "Keys", lost: 2, found: 1, total: 3 });
    expect(s.locations.map((r) => r.label)).toEqual(["Library", "Hostel"]);
  });

  it("gives return rates only for categories with 2+ posts", () => {
    expect(s.returnByCategory.map((r) => [r.label, r.returned, r.total])).toEqual([
      ["Phone", 2, 4], // 50%
      ["Keys", 1, 3], // 33%
    ]);
  });

  it("lists where open found items are kept", () => {
    expect(s.keptAt).toEqual([
      { label: "Library desk", count: 1 },
      { label: "With me", count: 1 },
    ]);
  });

  it("handles an empty board", () => {
    const e = boardStats([], NOW);
    expect(e.returnRate).toBeNull();
    expect(e.medianHoursToReturn).toBeNull();
    expect(pct(e.returnRate)).toBe("–");
  });
});

describe("formatting", () => {
  it.each([
    [null, "–"],
    [0.2, "1 h"],
    [5.4, "5 h"],
    [24, "1 day"],
    [36, "1.5 days"],
    [300, "13 days"],
  ])("%s hours → %s", (h, out) => {
    expect(fmtDuration(h)).toBe(out);
  });
  it("percent", () => expect(pct(0.426)).toBe("43%"));
});
