import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/supabase/server";
import { SettingsForm } from "./SettingsForm";

export const metadata: Metadata = { title: "Settings · IIMK Campus" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ welcome?: string; next?: string }> }) {
  const me = await getMyProfile();
  if (!me) redirect("/sign-in");
  const { welcome, next } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/lost-found";

  return (
    <main className="wrap">
      <div className="panel stack-8" style={{ gap: 16 }}>
        <div className="brand">
          <span className="eyebrow">{welcome ? "Welcome" : "Your profile"}</span>
          <h1 style={{ fontSize: 32, fontWeight: 800, fontStretch: "80%" }}>{welcome ? `Hi, ${me.name.split(" ")[0]}` : "Settings"}</h1>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          {welcome
            ? "Add a phone/WhatsApp number or hostel room if you like. We'll use it to prefill “How to reach you” when you post or reply. You can skip this."
            : "Your phone and hostel room are only visible to you. They prefill “How to reach you” on your posts and replies."}
        </p>
        <SettingsForm
          initial={{ name: me.name, phone: me.phone ?? "", hostel_room: me.hostel_room ?? "" }}
          email={me.email}
          welcome={Boolean(welcome)}
          next={safeNext}
        />
      </div>
    </main>
  );
}
