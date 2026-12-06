import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isAdminEmail, isAllowedEmail } from "@/lib/auth-domain";
import { serverEnv } from "@/lib/env";

/** Only allow same-site relative paths as the post-sign-in destination. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/lost-found";
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const fail = (reason: string) => NextResponse.redirect(new URL(`/sign-in?error=${reason}`, origin));

  if (!code) return fail(searchParams.get("error") ? "cancelled" : "auth");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail("auth");

  const user = data.user;
  const email = (user.email ?? "").toLowerCase();
  const env = serverEnv();
  const admin = createAdminClient();

  // 1. Institute accounts only.
  if (!isAllowedEmail(email, env.allowedDomains)) {
    await supabase.auth.signOut();
    // Remove the auth record Supabase just created, unless this person already has a profile.
    const { data: existing } = await admin.from("profiles").select("id").eq("id", user.id).maybeSingle();
    if (!existing) await admin.auth.admin.deleteUser(user.id);
    return fail("domain");
  }

  // 2. Create the shared campus profile on first sign-in (name + avatar from Google).
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = (meta.full_name || meta.name || email.split("@")[0]).slice(0, 80);
  const avatar = meta.avatar_url || meta.picture || null;
  const makeAdmin = isAdminEmail(email, env.adminEmails);

  const { data: profile } = await admin.from("profiles").select("id, role").eq("id", user.id).maybeSingle();
  if (!profile) {
    const { error: insErr } = await admin.from("profiles").insert({
      id: user.id,
      email,
      name,
      avatar_url: avatar,
      role: makeAdmin ? "admin" : "member",
    });
    if (insErr) {
      await supabase.auth.signOut();
      return fail("profile");
    }
    // Ask once for an optional phone and hostel room to prefill forms later.
    return NextResponse.redirect(new URL(`/settings?welcome=1&next=${encodeURIComponent(next)}`, origin));
  }

  const updates: Record<string, string | null> = { email, avatar_url: avatar };
  if (makeAdmin && profile.role !== "admin") updates.role = "admin"; // ADMIN_EMAILS only promotes, never demotes
  await admin.from("profiles").update(updates).eq("id", user.id);

  return NextResponse.redirect(new URL(next, origin));
}
