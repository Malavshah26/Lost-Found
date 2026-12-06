import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/auth-domain";
import { isConfigured, serverEnv } from "@/lib/env";
import { AppShell } from "@/components/AppShell";

// Every signed-in campus module sits inside this layout: shared auth check, profile and nav.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured()) redirect("/sign-in");
  const me = await getMyProfile();
  if (!me) redirect("/auth/sign-out?error=domain");
  if (!isAllowedEmail(me.email, serverEnv().allowedDomains)) redirect("/auth/sign-out?error=domain");

  return (
    <>
      <AppShell me={{ name: me.name, email: me.email, avatar_url: me.avatar_url, role: me.role }} />
      {children}
    </>
  );
}
