"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveSettings } from "./actions";

export function SettingsForm({
  initial,
  email,
  welcome,
  next,
}: {
  initial: { name: string; phone: string; hostel_room: string };
  email: string;
  welcome: boolean;
  next: string;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setSaved(false);
    const r = await saveSettings(v);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (welcome) router.push(next);
    else {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form className="form box" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="sName">Name</label>
        <input id="sName" className="input" maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <span className="hint">Shown on your posts and replies. Signed in as {email}.</span>
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="sPhone">Phone / WhatsApp (optional)</label>
          <input id="sPhone" className="input" inputMode="tel" maxLength={40} value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="sRoom">Hostel room (optional)</label>
          <input id="sRoom" className="input" maxLength={40} placeholder="e.g. H7-214" value={v.hostel_room} onChange={(e) => setV({ ...v, hostel_room: e.target.value })} />
        </div>
      </div>
      <div className="err" role="alert">
        {err}
      </div>
      {saved ? (
        <div className="hint" role="status">
          Saved.
        </div>
      ) : null}
      <div className="btnrow">
        <button className="btn ink" type="submit" disabled={busy}>
          {busy ? "Saving…" : welcome ? "Save and open the board" : "Save"}
        </button>
        {welcome ? (
          <button className="btn ghost" type="button" onClick={() => router.push(next)}>
            Skip for now
          </button>
        ) : null}
      </div>
    </form>
  );
}
