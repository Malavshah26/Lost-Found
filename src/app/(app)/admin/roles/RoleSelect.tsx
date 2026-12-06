"use client";
import { useState } from "react";
import { setRole } from "../../settings/actions";

type Role = "member" | "moderator" | "admin";

export function RoleSelect({ id, role }: { id: string; role: Role }) {
  const [value, setValue] = useState<Role>(role);
  const [msg, setMsg] = useState("");
  return (
    <div className="row" style={{ alignItems: "center" }}>
      <select
        className="input"
        style={{ width: "auto", minHeight: 36 }}
        aria-label="Role"
        value={value}
        onChange={async (e) => {
          const next = e.target.value as Role;
          const prev = value;
          setValue(next);
          setMsg("Saving…");
          const r = await setRole(id, next);
          if (!r.ok) {
            setValue(prev);
            setMsg(r.error);
          } else setMsg("Saved");
        }}
      >
        <option value="member">Member</option>
        <option value="moderator">Moderator</option>
        <option value="admin">Admin</option>
      </select>
      <span className="hint" role="status">
        {msg}
      </span>
    </div>
  );
}
