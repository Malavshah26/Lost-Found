import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient, getMyProfile } from "@/lib/supabase/server";
import { LostFoundApp } from "@/modules/lost-found/LostFoundApp";
import type { Lists } from "@/modules/lost-found/types";

export const metadata: Metadata = { title: "Lost & Found · IIMK Campus" };

// One client component renders the board, the report form and the item sheet.
// The child pages only exist so every URL in SPEC §8 resolves (and item links can 404).
export default async function LostFoundLayout({ children }: { children: React.ReactNode }) {
  const me = await getMyProfile();
  if (!me) redirect("/sign-in");
  const supabase = await createClient();
  const { data } = await supabase.from("campus_lists").select("list,value").eq("active", true).order("sort");
  const lists: Lists = { category: [], location: [], kept_at: [] };
  for (const r of (data ?? []) as { list: keyof Lists; value: string }[]) lists[r.list]?.push(r.value);

  return (
    <>
      <LostFoundApp me={{ id: me.id, name: me.name, role: me.role, phone: me.phone, hostel_room: me.hostel_room }} lists={lists} />
      {children}
    </>
  );
}
