"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { firstIssue, settingsInput } from "@/lib/lost-found/validation";

export type SettingsResult = { ok: true } | { ok: false; error: string; field?: string | null };

export async function saveSettings(input: { name: string; phone: string; hostel_room: string }): Promise<SettingsResult> {
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) {
    const i = firstIssue(parsed.error);
    return { ok: false, error: i.message, field: i.field };
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { ok: false, error: "Your session ended. Sign in again." };
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", uid);
  if (error) return { ok: false, error: "Couldn't save. Check your connection and try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setRole(target: string, role: "member" | "moderator" | "admin"): Promise<SettingsResult> {
  if (!["member", "moderator", "admin"].includes(role)) return { ok: false, error: "Choose a role." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", { target, new_role: role });
  if (error) return { ok: false, error: error.message || "Couldn't change the role." };
  revalidatePath("/admin/roles");
  return { ok: true };
}
