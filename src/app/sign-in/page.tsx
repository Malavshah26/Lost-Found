import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isConfigured, serverEnv } from "@/lib/env";
import { getMyProfile } from "@/lib/supabase/server";
import { GoogleButton } from "./GoogleButton";

export const metadata: Metadata = { title: "Sign in · IIMK Lost & Found" };

const ERRORS: Record<string, string> = {
  domain: "Use your IIMK email to sign in.",
  auth: "Sign-in didn't finish. Try again.",
  cancelled: "Sign-in was cancelled. Try again when you're ready.",
  profile: "We couldn't set up your account. Try again in a minute.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const configured = isConfigured();
  if (configured && (await getMyProfile())) redirect(next && next.startsWith("/") && !next.startsWith("//") ? next : "/lost-found");

  const domains = serverEnv().allowedDomains;
  const shown = domains.map((d) => "@" + d).join(" or ");

  return (
    <main className="signin">
      <div className="signin-card">
        <span className="eyebrow">IIM Kozhikode · Campus board</span>
        <h1 className="signin-title">
          Lost <span className="amp">&amp;</span> Found
        </h1>
        <p className="muted">
          One board for things lost and found on campus. Post in under a minute, see likely matches, and get things back
          to their owners.
        </p>
        {error && ERRORS[error] ? (
          <div className="notice warn" role="alert">
            {ERRORS[error]}
          </div>
        ) : null}
        {configured ? (
          <GoogleButton hd={domains.length === 1 ? domains[0] : undefined} next={next} />
        ) : (
          <div className="notice warn">
            This app isn&apos;t connected to its database yet. Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (see README).
          </div>
        )}
        <p className="hint">Only {shown || "institute"} accounts can sign in. Nothing on the board is public.</p>
      </div>
    </main>
  );
}
