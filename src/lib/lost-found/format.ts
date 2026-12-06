// Formatting rules from SPEC §7.

const DAY = 86_400_000;

/** "just now", "n min ago", "n h ago", "yesterday", "n days ago" */
export function ago(ts: string | number | Date | null | undefined, now: number = Date.now()): string {
  if (ts == null || ts === "") return "";
  const t = typeof ts === "number" ? ts : new Date(ts).getTime();
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " h ago";
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : d + " days ago";
}

/** "6 Dec", adding the year only when it isn't the current year (en-IN). */
export function fmtDate(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: y === now.getFullYear() ? undefined : "numeric",
  });
}

/** Today's date (YYYY-MM-DD) in the given IANA zone. Campus runs on IST. */
export function todayIn(timeZone = "Asia/Kolkata", now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Days a found item has waited, if it's an open found item 30+ days old; otherwise 0. */
export function unclaimedDays(
  it: { kind: string; status: string; created_at: string },
  now: number = Date.now(),
): number {
  if (it.kind !== "found" || it.status !== "open") return 0;
  const d = Math.floor((now - new Date(it.created_at).getTime()) / DAY);
  return d >= 30 ? d : 0;
}

export const TICKET_RE = /^LF-[0-9A-Z]{5}$/;
export function isTicket(s: string): boolean {
  return TICKET_RE.test(s);
}
