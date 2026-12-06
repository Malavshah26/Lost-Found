import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient, getMyProfile } from "@/lib/supabase/server";
import { RoleSelect } from "./RoleSelect";

export const metadata: Metadata = { title: "Roles · IIMK Campus" };

type Row = { id: string; email: string; name: string; role: "member" | "moderator" | "admin"; created_at: string };

export default async function RolesPage() {
  const me = await getMyProfile();
  if (!me || me.role !== "admin") notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("admin_list_profiles");
  const rows = (data ?? []) as Row[];

  return (
    <main className="wrap">
      <div className="brand">
        <span className="eyebrow">Admin</span>
        <h1 style={{ fontSize: 32, fontWeight: 800, fontStretch: "80%" }}>Roles</h1>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        Moderators (council members, security office staff) can remove posts and replies. Admins can also change roles.
        People appear here after their first sign-in.
      </p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td style={{ overflowWrap: "anywhere" }}>{r.email}</td>
                <td>{r.id === me.id ? <span className="hint">{r.role} (you)</span> : <RoleSelect id={r.id} role={r.role} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
