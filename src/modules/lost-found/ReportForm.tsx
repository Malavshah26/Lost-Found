"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { createItem, updateItem } from "./actions";
import { shrinkImage } from "./image";
import type { Item, Kind, Lists, Me } from "./types";

function localToday() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

const FIELD_IDS: Record<string, string> = {
  title: "fTitle",
  category: "fCategory",
  event_date: "fDate",
  location: "fLocation",
  spot: "fPlace",
  description: "fDesc",
  photo_path: "fPhoto",
  kept_at: "fKept",
  verify_question: "fVerify",
  reward: "fReward",
  contact: "fContact",
};

export function ReportForm({
  me,
  lists,
  initialKind,
  existing,
  existingPhotoUrl,
  defaultContact,
  onSaved,
  onCancel,
}: {
  me: Me;
  lists: Lists;
  initialKind: Kind;
  existing?: Item | null;
  existingPhotoUrl?: string | null;
  defaultContact: string;
  onSaved: (ticket: string, isNew: boolean) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<Kind>(existing?.kind ?? initialKind);
  const [v, setV] = useState({
    title: existing?.title ?? "",
    category: existing?.category ?? "",
    event_date: existing?.event_date ?? localToday(),
    location: existing?.location ?? "",
    spot: existing?.spot ?? "",
    description: existing?.description ?? "",
    kept_at: existing?.kept_at ?? "",
    verify_question: existing?.verify_question ?? "",
    reward: existing?.reward ?? "",
    contact: existing?.contact ?? defaultContact,
  });
  const [keepPhoto, setKeepPhoto] = useState<boolean>(Boolean(existing?.photo_path));
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "saving" | "uploading">("");
  const fileInput = useRef<HTMLInputElement>(null);
  const today = useMemo(() => localToday(), []);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);
  const shownPhoto = preview ?? (keepPhoto ? existingPhotoUrl : null);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((s) => ({ ...s, [k]: e.target.value }));

  function fail(message: string, field?: string | null) {
    setErr(message);
    const id = field ? FIELD_IDS[field] : null;
    if (id) document.getElementById(id)?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    // Quick checks in form order so the message points at the first problem (server checks again).
    if (!v.title.trim()) return fail("Add a short title, like “Black Wildcraft backpack”.", "title");
    if (!v.category) return fail("Choose a category.", "category");
    if (!v.event_date) return fail("Add the date.", "event_date");
    if (v.event_date > today) return fail("The date can't be in the future.", "event_date");
    if (!v.location) return fail("Choose where it was lost or found.", "location");
    if (kind === "found" && !v.kept_at) return fail("Say where the item is kept now.", "kept_at");
    if (!v.contact.trim()) return fail("Add a phone number or hostel room so people can reach you.", "contact");

    const sb = getBrowserClient();
    let photo_path: string | null = keepPhoto ? existing?.photo_path ?? null : null;
    let uploaded: string | null = null;
    if (file) {
      setBusy("uploading");
      const blob = await shrinkImage(file);
      const ext = blob.type === "image/jpeg" ? "jpg" : (file.name.split(".").pop() || "img").toLowerCase().slice(0, 5);
      const path = `${me.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await sb.storage.from("item-photos").upload(path, blob, {
        contentType: blob.type || file.type || "image/jpeg",
        upsert: false,
      });
      if (error) {
        setBusy("");
        return fail(
          /mime|type/i.test(error.message) ? "That image type isn't supported. Use a JPG or PNG." : "The photo didn't upload. Try a smaller photo, or post without one.",
          "photo_path",
        );
      }
      photo_path = uploaded = path;
    }

    setBusy("saving");
    const payload = { kind, ...v, photo_path };
    const r = existing ? await updateItem(existing.ticket, payload) : await createItem(payload);
    if (!r.ok) {
      if (uploaded) await sb.storage.from("item-photos").remove([uploaded]);
      setBusy("");
      return fail(r.error, r.field);
    }
    try {
      localStorage.setItem("lf-contact", v.contact.trim());
    } catch {}
    onSaved(r.ticket, !existing);
  }

  return (
    <form className="form" noValidate onSubmit={onSubmit}>
      <div className="toggle" role="group" aria-label="Report type">
        <button type="button" className="lost" aria-pressed={kind === "lost"} onClick={() => setKind("lost")}>
          I LOST IT
        </button>
        <button type="button" className="found" aria-pressed={kind === "found"} onClick={() => setKind("found")}>
          I FOUND IT
        </button>
      </div>

      <div className="field">
        <label htmlFor="fTitle">What is it?</label>
        <input id="fTitle" className="input" maxLength={80} placeholder="e.g. Grey HP laptop charger" value={v.title} onChange={set("title")} />
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="fCategory">Category</label>
          <select id="fCategory" className="input" value={v.category} onChange={set("category")}>
            <option value="">Choose category</option>
            {lists.category.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fDate">{kind === "lost" ? "Date lost" : "Date found"}</label>
          <input id="fDate" className="input" type="date" max={today} value={v.event_date} onChange={set("event_date")} />
        </div>
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="fLocation">Where</label>
          <select id="fLocation" className="input" value={v.location} onChange={set("location")}>
            <option value="">Choose location</option>
            {lists.location.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="fPlace">Spot (optional)</label>
          <input id="fPlace" className="input" maxLength={80} placeholder="e.g. CR-4, back row · Hostel block and room" value={v.spot} onChange={set("spot")} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="fDesc">Description</label>
        <textarea
          id="fDesc"
          className="input"
          maxLength={500}
          placeholder="Colour, brand, stickers, what was inside. Leave out card or ID numbers."
          value={v.description}
          onChange={set("description")}
        />
      </div>
      <div className="field">
        <label htmlFor="fPhoto">Photo</label>
        <input
          id="fPhoto"
          ref={fileInput}
          className="input"
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        {shownPhoto ? (
          <div className="preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shownPhoto} alt="Selected photo" />
            <button
              className="btn small ghost"
              type="button"
              onClick={() => {
                setFile(null);
                setKeepPhoto(false);
                if (fileInput.current) fileInput.current.value = "";
              }}
            >
              Remove photo
            </button>
          </div>
        ) : null}
        <span className="hint">A clear photo helps owners recognise their things. For found ID cards, cover the details.</span>
      </div>

      {kind === "found" ? (
        <div className="two">
          <div className="field">
            <label htmlFor="fKept">Kept at</label>
            <select id="fKept" className="input" value={v.kept_at} onChange={set("kept_at")}>
              <option value="">Where is it now?</option>
              {lists.kept_at.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="fVerify">Verification question</label>
            <input id="fVerify" className="input" maxLength={120} placeholder="e.g. Ask them the phone's wallpaper" value={v.verify_question} onChange={set("verify_question")} />
          </div>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="fReward">Reward</label>
          <input id="fReward" className="input" maxLength={60} placeholder="Optional, e.g. Treat at the canteen" value={v.reward} onChange={set("reward")} />
        </div>
      )}

      <div className="field">
        <label htmlFor="fContact">How to reach you</label>
        <input id="fContact" className="input" maxLength={80} placeholder="e.g. 98765 43210, or hostel room" value={v.contact} onChange={set("contact")} />
        <span className="hint">Add your phone number and people can WhatsApp or call you in one tap. Everyone signed in can see this.</span>
      </div>

      <div className="err" role="alert">
        {err}
      </div>
      <div className="btnrow">
        <button className="btn ink" type="submit" disabled={Boolean(busy)}>
          {busy === "uploading" ? "Uploading photo…" : busy === "saving" ? "Saving…" : existing ? "Save changes" : "Post to board"}
        </button>
        <button className="btn ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
