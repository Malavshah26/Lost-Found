import { describe, expect, it } from "vitest";
import { ago, fmtDate, isTicket, todayIn, unclaimedDays } from "@/lib/lost-found/format";
import { isAdminEmail, isAllowedEmail, parseList } from "@/lib/auth-domain";
import { firstIssue, itemInput, replyInput } from "@/lib/lost-found/validation";

describe("relative times (SPEC §7)", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");
  it.each([
    [now - 10_000, "just now"],
    [now - 5 * 60_000, "5 min ago"],
    [now - 3 * 3_600_000, "3 h ago"],
    [now - 30 * 3_600_000, "yesterday"],
    [now - 4 * 86_400_000, "4 days ago"],
  ])("%s → %s", (ts, want) => expect(ago(ts, now)).toBe(want));
});

describe("dates", () => {
  it("shows '6 Dec' this year and adds the year otherwise", () => {
    const now = new Date(2026, 11, 6);
    expect(fmtDate("2026-12-06", now)).toBe("6 Dec");
    expect(fmtDate("2025-12-06", now)).toBe("6 Dec 2025");
  });
  it("IST today", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-12-06T20:00:00Z"))).toBe("2026-12-07");
  });
  it("unclaimed only for open found items 30+ days old", () => {
    const now = Date.parse("2026-12-06T00:00:00Z");
    const old = new Date(now - 31 * 86_400_000).toISOString();
    expect(unclaimedDays({ kind: "found", status: "open", created_at: old }, now)).toBe(31);
    expect(unclaimedDays({ kind: "lost", status: "open", created_at: old }, now)).toBe(0);
    expect(unclaimedDays({ kind: "found", status: "returned", created_at: old }, now)).toBe(0);
    expect(unclaimedDays({ kind: "found", status: "open", created_at: new Date(now - 29 * 86_400_000).toISOString() }, now)).toBe(0);
  });
  it("tag numbers look like LF-XXXXX", () => {
    expect(isTicket("LF-8K2QD")).toBe(true);
    expect(isTicket("LF-8k2qd")).toBe(false);
    expect(isTicket("LF-8K2Q")).toBe(false);
  });
});

describe("email domain check", () => {
  const domains = parseList("iimk.ac.in, @iimk.edu.in");
  it.each([
    ["student@iimk.ac.in", true],
    ["Student@IIMK.AC.IN", true],
    ["phd@pgp.iimk.ac.in", true],
    ["x@iimk.edu.in", true],
    ["someone@gmail.com", false],
    ["evil@iimk.ac.in.attacker.com", false],
    ["evil@notiimk.ac.in", false],
    ["", false],
    ["no-at-sign", false],
  ])("%s → %s", (email, ok) => expect(isAllowedEmail(email, domains)).toBe(ok));
  it("rejects everything if no domain is configured", () => {
    expect(isAllowedEmail("a@iimk.ac.in", [])).toBe(false);
  });
  it("admin emails", () => {
    expect(isAdminEmail("Head@iimk.ac.in", parseList("head@iimk.ac.in,b@iimk.ac.in"))).toBe(true);
    expect(isAdminEmail("x@iimk.ac.in", parseList(""))).toBe(false);
  });
});

describe("report form validation", () => {
  const good = {
    kind: "found",
    title: "Blue bottle",
    category: "Water bottle",
    event_date: "2026-01-01",
    location: "Library",
    kept_at: "Library desk",
    contact: "98xxxxxx",
  };
  it("accepts a valid found report and strips lost-only fields", () => {
    const r = itemInput.parse({ ...good, reward: "chai" });
    expect(r.reward).toBeNull();
    expect(r.spot).toBeNull();
  });
  it("acceptance test 2: found without 'Kept at' says where to fix", () => {
    const r = itemInput.safeParse({ ...good, kept_at: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssue(r.error)).toEqual({ field: "kept_at", message: "Say where the item is kept now." });
  });
  it("acceptance test 3: a future date is rejected", () => {
    const r = itemInput.safeParse({ ...good, event_date: "2999-01-01" });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssue(r.error).message).toBe("The date can't be in the future.");
  });
  it("missing title comes first with the example message", () => {
    const r = itemInput.safeParse({ ...good, title: "  ", contact: "" });
    if (!r.success) expect(firstIssue(r.error).message).toBe("Add a short title, like “Black Wildcraft backpack”.");
    else throw new Error("should fail");
  });
  it("lost reports drop kept-at and verification question", () => {
    const r = itemInput.parse({ ...good, kind: "lost", verify_question: "wallpaper", reward: "Treat" });
    expect(r.kept_at).toBeNull();
    expect(r.verify_question).toBeNull();
    expect(r.reward).toBe("Treat");
  });
  it("length limits", () => {
    expect(itemInput.safeParse({ ...good, title: "x".repeat(81) }).success).toBe(false);
    expect(itemInput.safeParse({ ...good, description: "x".repeat(501) }).success).toBe(false);
    expect(replyInput.safeParse({ note: "x".repeat(401), contact: "a" }).success).toBe(false);
    expect(replyInput.safeParse({ note: "mine", contact: "" }).success).toBe(false);
  });
});
