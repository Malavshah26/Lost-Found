"use server";
// Writes for the Lost & Found module. Input is validated with Zod here; access rules are
// enforced again by RLS and triggers in supabase/migrations. Contacts are never logged.

import { createClient } from "@/lib/supabase/server";
import { firstIssue, itemInput, replyInput } from "@/lib/lost-found/validation";
import { isTicket } from "@/lib/lost-found/format";
import type { ActionResult } from "./types";

const BUCKET = "item-photos";

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, uid: (data?.claims?.sub as string | undefined) ?? null };
}

type DbError = { message?: string; code?: string } | null;

function friendly(e: DbError): string {
  const m = e?.message ?? "";
  const tagged = /(rate_limit|future_date|bad_list):\s*(.*)$/.exec(m);
  if (tagged) return tagged[2];
  if (m.includes("row-level security")) return "You can't do that on this post.";
  if (e?.code === "42501" && m) return m; // our trigger messages are written for people
  if (m.includes("found_needs_kept_at")) return "Say where the item is kept now.";
  return "Couldn't save. Check your connection and try again.";
}

const SIGNED_OUT = { ok: false as const, error: "Your session ended. Sign in again." };

export async function createItem(raw: unknown): Promise<ActionResult<{ ticket: string }>> {
  const parsed = itemInput.safeParse(raw);
  if (!parsed.success) {
    const i = firstIssue(parsed.error);
    return { ok: false, error: i.message, field: i.field };
  }
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const v = parsed.data;
  if (v.photo_path && !v.photo_path.startsWith(uid + "/")) return { ok: false, error: "That photo couldn't be attached. Try again." };

  const { data, error } = await supabase
    .from("items")
    .insert({ ...v, owner_id: uid })
    .select("ticket")
    .single();
  if (error || !data) return { ok: false, error: friendly(error) };
  return { ok: true, ticket: data.ticket as string };
}

export async function updateItem(ticket: string, raw: unknown): Promise<ActionResult<{ ticket: string }>> {
  if (!isTicket(ticket)) return { ok: false, error: "That post isn't on the board anymore." };
  const parsed = itemInput.safeParse(raw);
  if (!parsed.success) {
    const i = firstIssue(parsed.error);
    return { ok: false, error: i.message, field: i.field };
  }
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const v = parsed.data;

  const { data: old } = await supabase.from("items").select("id,owner_id,photo_path").eq("ticket", ticket).maybeSingle();
  if (!old) return { ok: false, error: "That post isn't on the board anymore." };
  if (old.owner_id !== uid) return { ok: false, error: "You can only edit your own posts." };
  if (v.photo_path && v.photo_path !== old.photo_path && !v.photo_path.startsWith(uid + "/")) {
    return { ok: false, error: "That photo couldn't be attached. Try again." };
  }

  const { data, error } = await supabase.from("items").update(v).eq("id", old.id).select("ticket");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "You can only edit your own posts." };

  if (old.photo_path && old.photo_path !== v.photo_path) {
    await supabase.storage.from(BUCKET).remove([old.photo_path]);
  }
  return { ok: true, ticket };
}

export async function setItemStatus(ticket: string, status: "open" | "returned"): Promise<ActionResult> {
  if (!isTicket(ticket) || (status !== "open" && status !== "returned")) return { ok: false, error: "Try again." };
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data, error } = await supabase
    .from("items")
    .update({ status })
    .eq("ticket", ticket)
    .eq("owner_id", uid)
    .select("id");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "Only the person who posted this can change it." };
  return { ok: true };
}

/** Owner deletes their post. The photo is deleted from Storage too (SPEC §5). */
export async function deleteItem(ticket: string): Promise<ActionResult> {
  if (!isTicket(ticket)) return { ok: false, error: "That post isn't on the board anymore." };
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data, error } = await supabase
    .from("items")
    .delete()
    .eq("ticket", ticket)
    .eq("owner_id", uid)
    .select("photo_path");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "Only the person who posted this can delete it." };
  const photo = data[0].photo_path as string | null;
  if (photo) await supabase.storage.from(BUCKET).remove([photo]);
  return { ok: true };
}

/** Moderator hides a post from the board (status = removed). */
export async function moderatorRemoveItem(ticket: string): Promise<ActionResult> {
  if (!isTicket(ticket)) return { ok: false, error: "That post isn't on the board anymore." };
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data, error } = await supabase.from("items").update({ status: "removed" }).eq("ticket", ticket).select("id");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "Only moderators can remove posts." };
  return { ok: true };
}

export async function addReply(ticket: string, raw: unknown): Promise<ActionResult> {
  if (!isTicket(ticket)) return { ok: false, error: "That post isn't on the board anymore." };
  const parsed = replyInput.safeParse(raw);
  if (!parsed.success) {
    const i = firstIssue(parsed.error);
    return { ok: false, error: i.message, field: i.field };
  }
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data: item } = await supabase.from("items").select("id,kind,status,owner_id").eq("ticket", ticket).maybeSingle();
  if (!item) return { ok: false, error: "That post isn't on the board anymore." };
  if (item.owner_id === uid) return { ok: false, error: "You can't reply to your own post." };
  if (item.status !== "open") return { ok: false, error: "This post is closed, so it can't take replies." };

  const { error } = await supabase.from("responses").insert({
    item_id: item.id,
    author_id: uid,
    type: item.kind === "found" ? "mine" : "seen",
    note: parsed.data.note,
    contact: parsed.data.contact,
  });
  if (error) return { ok: false, error: friendly(error) };
  return { ok: true };
}

export async function withdrawReply(id: string): Promise<ActionResult> {
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data, error } = await supabase.from("responses").delete().eq("id", id).eq("author_id", uid).select("id");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "You can only withdraw your own replies." };
  return { ok: true };
}

export async function moderatorRemoveReply(id: string): Promise<ActionResult> {
  const { supabase, uid } = await session();
  if (!uid) return SIGNED_OUT;
  const { data, error } = await supabase
    .from("responses")
    .update({ removed_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "Only moderators can remove replies." };
  return { ok: true };
}
