import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isTicket } from "@/lib/lost-found/format";

/** Looks up a post by tag number as the signed-in user (RLS hides removed posts from members). */
export const findItem = cache(async (raw: string) => {
  const ticket = decodeURIComponent(raw).toUpperCase();
  if (!isTicket(ticket)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("ticket,title,owner_id").eq("ticket", ticket).maybeSingle();
  return data as { ticket: string; title: string; owner_id: string } | null;
});
