"use client";
import { useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { ago, fmtDate } from "@/lib/lost-found/format";
import { matchesFor } from "@/lib/lost-found/matching";
import { findPhone, whatsappLink } from "@/lib/lost-found/phone";
import { addReply, deleteItem, moderatorRemoveItem, moderatorRemoveReply, setItemStatus, withdrawReply } from "./actions";
import { ItemArt } from "./ItemArt";
import { statusLabel } from "./TagCard";
import { REPLY_COLUMNS, type Item, type Me, type Reply } from "./types";

/** Contact text with Copy, plus one-tap WhatsApp and Call buttons when it holds a phone number. */
function CopyBox({ text, message, onCopied }: { text: string; message: string; onCopied: (msg: string) => void }) {
  const code = useRef<HTMLElement>(null);
  const phone = findPhone(text);
  return (
    <div className="contact">
      <code ref={code}>{text}</code>
      {phone ? (
        <>
          <a className="btn small wa" href={whatsappLink(phone, message)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          <a className="btn small" href={"tel:" + phone.tel}>
            Call
          </a>
        </>
      ) : null}
      <button
        className="btn small"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            onCopied("Copied");
          } catch {
            const el = code.current;
            if (el) {
              const r = document.createRange();
              r.selectNodeContents(el);
              const s = getSelection();
              s?.removeAllRanges();
              s?.addRange(r);
            }
            onCopied("Selected — copy it from here");
          }
        }}
      >
        Copy
      </button>
    </div>
  );
}

export function ItemDetail({
  it,
  all,
  me,
  photoUrl,
  names,
  defaultContact,
  refreshKey,
  onOpen,
  onEdit,
  onClosed,
  onChanged,
  onSeen,
  toast,
}: {
  it: Item;
  all: Item[];
  me: Me;
  photoUrl: string | null;
  names: Record<string, string>;
  defaultContact: string;
  refreshKey: number;
  onOpen: (ticket: string) => void;
  onEdit: () => void;
  onClosed: () => void;
  onChanged: () => void;
  onSeen: (itemId: string, at: string) => void;
  toast: (msg: string) => void;
}) {
  const mine = it.owner_id === me.id;
  const isMod = me.role === "moderator" || me.role === "admin";
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [rcontact, setRcontact] = useState(defaultContact);
  const [rerr, setRerr] = useState("");
  const [sending, setSending] = useState(false);

  // Load replies (with contacts) for this item; reload on realtime changes.
  useEffect(() => {
    let live = true;
    getBrowserClient()
      .from("responses")
      .select(REPLY_COLUMNS)
      .eq("item_id", it.id)
      .is("removed_at", null)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (live && data) setReplies(data as Reply[]);
      });
    return () => {
      live = false;
    };
  }, [it.id, refreshKey]);

  // The poster has now seen every reply: clears the "n new" chip.
  useEffect(() => {
    if (!mine || replies === null) return;
    const latest = replies.reduce((m, r) => (r.created_at > m ? r.created_at : m), it.created_at);
    getBrowserClient()
      .rpc("mark_item_seen", { p_item: it.id })
      .then(() => onSeen(it.id, latest));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, it.id, replies]);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, done: string, after?: () => void) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (!r.ok) return toast(r.error || "Couldn't save. Try again.");
    toast(done);
    onChanged();
    after?.();
  }

  const label = statusLabel(it);
  const matches = it.status === "open" ? matchesFor(it, all) : [];
  const who = (uid: string) => (uid === me.id ? "You" : names[uid] || "A campus member");

  return (
    <>
      <div className="btnrow">
        <span className={"kind " + label.cls}>{label.text}</span>
      </div>
      <div className="d-title">{it.title}</div>
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="d-photo" src={photoUrl} alt={"Photo of " + it.title} />
      ) : !it.photo_path ? (
        <div className="d-art">
          <ItemArt category={it.category} kind={it.kind} />
        </div>
      ) : null}
      {it.description ? <p className="d-desc">{it.description}</p> : null}

      <dl className="facts">
        <dt>Category</dt>
        <dd>{it.category}</dd>
        <dt>Where</dt>
        <dd>
          {it.location}
          {it.spot ? " · " + it.spot : ""}
        </dd>
        <dt>{it.kind === "lost" ? "Lost on" : "Found on"}</dt>
        <dd>{fmtDate(it.event_date)}</dd>
        {it.kind === "found" && it.kept_at ? (
          <>
            <dt>Kept at</dt>
            <dd>{it.kept_at}</dd>
          </>
        ) : null}
        {it.kind === "lost" && it.reward ? (
          <>
            <dt>Reward</dt>
            <dd>{it.reward}</dd>
          </>
        ) : null}
        <dt>Posted</dt>
        <dd>
          {who(it.owner_id)} · {ago(it.created_at)}
        </dd>
        {it.status === "returned" && it.resolved_at ? (
          <>
            <dt>Returned</dt>
            <dd>{ago(it.resolved_at)}</dd>
          </>
        ) : null}
      </dl>

      <div className="box">
        <h3>{it.kind === "lost" ? "Contact the owner" : "Contact the finder"}</h3>
        <CopyBox
          text={it.contact}
          message={`Hi! I saw your post ${it.ticket} (${it.title}) on IIMK Lost & Found.`}
          onCopied={toast}
        />
        {it.kind === "found" && it.verify_question ? <div className="hint">Finder will check: {it.verify_question}</div> : null}
      </div>

      {mine || isMod ? (
        <div className="btnrow">
          {confirm ? (
            <>
              <span className="hint">{mine ? "Delete this post for everyone?" : "Remove this post from the board?"}</span>
              <button
                className="btn small danger"
                type="button"
                disabled={busy}
                onClick={() =>
                  mine
                    ? run(() => deleteItem(it.ticket), "Post deleted", onClosed)
                    : run(() => moderatorRemoveItem(it.ticket), "Post removed", onClosed)
                }
              >
                {mine ? "Yes, delete" : "Yes, remove"}
              </button>
              <button className="btn small ghost" type="button" onClick={() => setConfirm(false)}>
                Keep it
              </button>
            </>
          ) : (
            <>
              {mine && it.status === "open" ? (
                <button className="btn small ink" type="button" disabled={busy} onClick={() => run(() => setItemStatus(it.ticket, "returned"), "Marked as returned")}>
                  {it.kind === "lost" ? "I got it back" : "Returned to owner"}
                </button>
              ) : null}
              {mine && it.status === "returned" ? (
                <button className="btn small" type="button" disabled={busy} onClick={() => run(() => setItemStatus(it.ticket, "open"), "Reopened")}>
                  Reopen
                </button>
              ) : null}
              {mine ? (
                <button className="btn small" type="button" onClick={onEdit}>
                  Edit
                </button>
              ) : null}
              {mine || it.status !== "removed" ? (
                <button className="btn small danger" type="button" onClick={() => setConfirm(true)}>
                  {mine ? "Delete" : "Remove (moderator)"}
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {matches.length ? (
        <div className="box">
          <h3>{it.kind === "lost" ? "Found items that might be this" : "Lost reports that might match"}</h3>
          {matches.map(({ item: o }) => (
            <div className="match" key={o.id}>
              <div className="t">
                <b>{o.title}</b>
                <span>
                  {o.ticket} · {o.location} · {fmtDate(o.event_date)}
                </span>
              </div>
              <button className="btn small" type="button" onClick={() => onOpen(o.ticket)}>
                View
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="box">
        <h3>Replies{replies?.length ? ` (${replies.length})` : ""}</h3>
        {replies === null ? (
          <div className="hint">Loading replies…</div>
        ) : !replies.length ? (
          <div className="hint">
            {it.kind === "lost"
              ? "No replies yet. If you've seen it, reply below."
              : "No claims yet. If it's yours, reply below with something only the owner would know."}
          </div>
        ) : (
          replies.map((r) => (
            <div className="resp" key={r.id}>
              <div className="who">
                <b>{who(r.author_id)}</b> · {r.type === "mine" ? "says it's theirs" : "has found or seen it"} · {ago(r.created_at)}
              </div>
              <p>{r.note}</p>
              {r.contact ? (
                <CopyBox text={r.contact} message={`Hi! About your reply on ${it.ticket} (${it.title}) on IIMK Lost & Found.`} onCopied={toast} />
              ) : null}
              {r.author_id === me.id || isMod ? (
                <div>
                  <button
                    className="btn small ghost"
                    type="button"
                    onClick={() =>
                      r.author_id === me.id
                        ? run(() => withdrawReply(r.id), "Reply withdrawn")
                        : run(() => moderatorRemoveReply(r.id), "Reply removed")
                    }
                  >
                    {r.author_id === me.id ? "Withdraw reply" : "Remove reply"}
                  </button>
                </div>
              ) : null}
            </div>
          ))
        )}

        {it.status === "open" && !mine ? (
          <form
            className="reply-form"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              setRerr("");
              if (!note.trim()) {
                setRerr("Add a short note.");
                document.getElementById("rNote")?.focus();
                return;
              }
              if (!rcontact.trim()) {
                setRerr("Add how they can reach you.");
                document.getElementById("rContact")?.focus();
                return;
              }
              setSending(true);
              const r = await addReply(it.ticket, { note, contact: rcontact });
              setSending(false);
              if (!r.ok) return setRerr(r.error);
              try {
                localStorage.setItem("lf-contact", rcontact.trim());
              } catch {}
              setNote("");
              toast("Reply posted");
              onChanged();
            }}
          >
            <div className="field">
              <label htmlFor="rNote">Your reply</label>
              <textarea
                id="rNote"
                className="input"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  it.kind === "found"
                    ? "Describe it so the finder can tell it's yours: marks, case colour, what's inside."
                    : "Where did you see or pick it up? Where is it now?"
                }
              />
            </div>
            <div className="field">
              <label htmlFor="rContact">How to reach you</label>
              <input id="rContact" className="input" maxLength={80} placeholder="e.g. 98765 43210, or hostel room" value={rcontact} onChange={(e) => setRcontact(e.target.value)} />
            </div>
            <div className="err" role="alert">
              {rerr}
            </div>
            <div>
              <button className={"btn " + (it.kind === "found" ? "lost" : "found")} type="submit" disabled={sending}>
                {sending ? "Sending…" : it.kind === "found" ? "It's mine" : "I found it"}
              </button>
            </div>
          </form>
        ) : null}
      </div>

      <div className="hint">
        Share this post: copy the link or quote tag <span className="mono">{it.ticket}</span> in your section group.{" "}
        <button
          type="button"
          className="btn small ghost"
          style={{ marginLeft: 4 }}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.origin + "/lost-found/item/" + it.ticket);
              toast("Link copied");
            } catch {
              toast("Copy the link from the address bar");
            }
          }}
        >
          Copy link
        </button>
      </div>
    </>
  );
}
