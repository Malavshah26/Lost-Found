// Email-domain rules for sign-in. Domains come from ALLOWED_EMAIL_DOMAIN (comma separated).

export function parseList(raw: string | undefined | null): string[] {
  return String(raw ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/**
 * True when the email belongs to one of the allowed domains, or a subdomain of one
 * (so "iimk.ac.in" also allows "name@pgp.iimk.ac.in"). Anything else is rejected.
 */
export function isAllowedEmail(email: string | null | undefined, domains: string[]): boolean {
  if (!email || domains.length === 0) return false;
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  const host = email.slice(at + 1).trim().toLowerCase();
  return domains.some((d) => host === d || host.endsWith("." + d));
}

export function isAdminEmail(email: string | null | undefined, adminEmails: string[]): boolean {
  if (!email) return false;
  return adminEmails.includes(email.trim().toLowerCase());
}
