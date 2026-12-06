"use client";
import { ago, fmtDate, unclaimedDays } from "@/lib/lost-found/format";
import { ItemArt } from "./ItemArt";
import type { Item } from "./types";

type CardItem = Pick<
  Item,
  "ticket" | "kind" | "status" | "title" | "category" | "location" | "spot" | "event_date" | "kept_at" | "created_at"
>;

export function statusLabel(it: { kind: string; status: string }) {
  if (it.status === "returned") return { cls: "returned", text: "RETURNED" };
  if (it.status === "removed") return { cls: "removed", text: "REMOVED" };
  if (it.status === "archived") return { cls: "returned", text: "ARCHIVED" };
  return { cls: it.kind, text: it.kind.toUpperCase() };
}

/** A "luggage tag" card (SPEC §3.1 Board). */
export function TagCard({
  it,
  photoUrl,
  replies = 0,
  fresh = 0,
  example = false,
  onOpen,
}: {
  it: CardItem;
  /** Signed photo URL. undefined = the post has a photo that is still loading; null = no photo. */
  photoUrl?: string | null;
  replies?: number;
  fresh?: number;
  example?: boolean;
  onOpen?: () => void;
}) {
  const label = statusLabel(it);
  const old = example ? 0 : unclaimedDays(it);
  const body = (
    <>
      <div className="stub">
        <span className={"kind " + label.cls}>{label.text}</span>
        <span className="no mono">
          {it.ticket}
          <span className="hole" aria-hidden="true" />
        </span>
      </div>
      <div className="media">
        {photoUrl ? (
          <>
            {/* The same photo, blurred, fills the frame behind the whole photo, so every card is the same size without dark bars. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ph-fill" src={photoUrl} alt="" aria-hidden="true" loading="lazy" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ph" src={photoUrl} alt="" loading="lazy" />
          </>
        ) : photoUrl === null ? (
          <ItemArt category={it.category} kind={it.kind} />
        ) : null}
      </div>
      <div className="body">
        <h3>{it.title}</h3>
        <div className="meta">
          <span>
            {it.category} · {it.location}
            {it.spot ? ` (${it.spot})` : ""}
          </span>
          <span>
            {it.kind === "lost" ? "Lost " : "Found "}
            {fmtDate(it.event_date)}
            {example ? "" : " · posted " + ago(it.created_at)}
          </span>
        </div>
        {example || fresh || replies || (it.kind === "found" && it.status === "open" && it.kept_at) || old ? (
          <div className="chips">
            {example ? <span className="chip">Example</span> : null}
            {fresh ? <span className="chip new">{fresh} new</span> : null}
            {replies ? <span className="chip">{replies === 1 ? "1 reply" : `${replies} replies`}</span> : null}
            {it.kind === "found" && it.status === "open" && it.kept_at ? <span className="chip">At: {it.kept_at}</span> : null}
            {old ? <span className="chip age">Unclaimed {old} days</span> : null}
          </div>
        ) : null}
      </div>
    </>
  );

  const cls = "tag" + (it.status === "returned" ? " is-returned" : "") + (example ? " example" : "");
  if (example) return <div className={cls}>{body}</div>;
  return (
    <button type="button" className={cls} aria-label={`${label.text}: ${it.title}, ${it.ticket}`} onClick={onOpen}>
      {body}
    </button>
  );
}
