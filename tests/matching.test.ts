import { describe, expect, it } from "vitest";
import { keywords, matchesFor, matchScore, type Matchable } from "@/lib/lost-found/matching";

const base = (over: Partial<Matchable>): Matchable => ({
  id: Math.random().toString(36).slice(2),
  kind: "lost",
  status: "open",
  title: "",
  description: null,
  category: "Other",
  location: "Other",
  event_date: "2026-12-01",
  ...over,
});

describe("keywords", () => {
  it("lowercases, splits on non-alphanumerics, drops short words and stopwords", () => {
    expect([...keywords("Black boAt earphones, with the CASE!")].sort()).toEqual(["boat", "case", "earphones"]);
  });
  it("handles null", () => {
    expect(keywords(null).size).toBe(0);
  });
});

describe("matchScore (SPEC §6)", () => {
  it("+3 same category, +2 same location, +1 per shared keyword, +1 within 7 days", () => {
    const x = base({ category: "Earphones", location: "Library", title: "Black boAt earphones", event_date: "2026-12-01" });
    const c = base({ kind: "found", category: "Earphones", location: "Library", title: "boAt earphones case", event_date: "2026-12-05" });
    // 3 + 2 + (boat, earphones) 2 + date 1
    expect(matchScore(x, c)).toBe(8);
  });
  it("dates more than 7 days apart don't score", () => {
    const x = base({ event_date: "2026-12-01", category: "A", location: "A" });
    expect(matchScore(x, base({ event_date: "2026-12-08", category: "B", location: "B" }))).toBe(1); // exactly 7 days
    expect(matchScore(x, base({ event_date: "2026-12-09", category: "B", location: "B" }))).toBe(0);
  });
  it("stopwords like 'black' and 'lost' never count", () => {
    const x = base({ title: "lost black bag", category: "A", location: "A", event_date: "2026-01-01" });
    const c = base({ title: "found black bag", category: "B", location: "B", event_date: "2026-06-01" });
    expect(matchScore(x, c)).toBe(1); // only "bag"
  });
  it("description counts too", () => {
    const x = base({ title: "Bottle", description: "Milton steel", category: "A", location: "A", event_date: "2026-01-01" });
    const c = base({ title: "Flask", description: "steel milton", category: "B", location: "B", event_date: "2026-06-01" });
    expect(matchScore(x, c)).toBe(2);
  });
});

describe("matchesFor", () => {
  it("acceptance test 5: lost boAt earphones and found boAt case match each other", () => {
    const lost = base({ kind: "lost", title: "Black boAt earphones", category: "Earphones", location: "Library", event_date: "2026-12-02" });
    const found = base({ kind: "found", title: "boAt earphones case", category: "Earphones", location: "Library", event_date: "2026-12-04" });
    const all = [lost, found];
    expect(matchesFor(lost, all).map((m) => m.item.id)).toEqual([found.id]);
    expect(matchesFor(found, all).map((m) => m.item.id)).toEqual([lost.id]);
  });
  it("only open items of the opposite kind, score ≥ 4, best first, top 4", () => {
    const x = base({ kind: "lost", category: "Phone", location: "Hostel", title: "iphone blue case" });
    const strong = base({ kind: "found", category: "Phone", location: "Hostel", title: "iphone blue case" });
    const ok = base({ kind: "found", category: "Phone", location: "Library", title: "phone" }); // 3 + 1 date = 4
    const weak = base({ kind: "found", category: "Keys", location: "Hostel", title: "keys" }); // 2 + 1 = 3
    const sameKind = base({ kind: "lost", category: "Phone", location: "Hostel", title: "iphone" });
    const closed = base({ kind: "found", status: "returned", category: "Phone", location: "Hostel", title: "iphone" });
    const extra = Array.from({ length: 5 }, () => base({ kind: "found", category: "Phone", location: "Hostel" }));
    const res = matchesFor(x, [x, ok, weak, sameKind, closed, strong, ...extra]);
    expect(res).toHaveLength(4);
    expect(res[0].item).toBe(strong);
    expect(res.every((m) => m.score >= 4 && m.item.kind === "found" && m.item.status === "open")).toBe(true);
    expect(res.map((m) => m.item)).not.toContain(weak);
  });
});
