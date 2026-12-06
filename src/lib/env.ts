import { parseList } from "./auth-domain";

// Public values are inlined at build time; keep the literal process.env.NEXT_PUBLIC_* reads.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** Server-only settings. Never import these into client components. */
export function serverEnv() {
  return {
    allowedDomains: parseList(process.env.ALLOWED_EMAIL_DOMAIN ?? "iimk.ac.in"),
    adminEmails: parseList(process.env.ADMIN_EMAILS),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    appUrl: (process.env.APP_URL ?? "").replace(/\/$/, ""),
  };
}

export function isConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}
