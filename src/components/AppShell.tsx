"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Shared campus nav. New modules add an entry here and a folder under src/app/(app)/.
const MODULES: { href: string; label: string; ready: boolean }[] = [
  { href: "/lost-found", label: "Lost & Found", ready: true },
  { href: "/carpool", label: "Carpool", ready: false },
  { href: "/laundry", label: "Washing machines", ready: false },
  { href: "/bus", label: "Bus", ready: false },
  { href: "/mess", label: "Mess menu", ready: false },
];

type Me = { name: string; email: string; avatar_url: string | null; role: string };

export function AppShell({ me }: { me: Me }) {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  // Close the account menu on navigation and on outside click.
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false;
    }
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  const initial = (me.name || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="shell-top">
      <div className="shell-inner">
        <Link href="/lost-found" className="shell-brand">
          IIMK Campus
        </Link>
        <nav className="shell-nav" aria-label="Campus modules">
          {MODULES.map((m) =>
            m.ready ? (
              <Link key={m.href} href={m.href} aria-current={path.startsWith(m.href) ? "page" : undefined}>
                {m.label}
              </Link>
            ) : (
              <span key={m.href} className="soon" aria-disabled="true" title="Coming soon">
                {m.label}
                <small>soon</small>
              </span>
            ),
          )}
        </nav>
        <details className="shell-user" ref={menu}>
          <summary aria-label="Account menu">
            {me.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="avatar" src={me.avatar_url} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar">{initial}</span>
            )}
          </summary>
          <div className="menu">
            <div className="who">
              <b>{me.name}</b>
              {me.email}
              {me.role !== "member" ? <span> · {me.role}</span> : null}
            </div>
            <Link href="/lost-found/mine">My posts</Link>
            <Link href="/settings">Settings</Link>
            {me.role === "admin" ? <Link href="/admin/roles">Roles</Link> : null}
            <form action="/auth/sign-out" method="post">
              <button type="submit" style={{ width: "100%" }}>
                Sign out
              </button>
            </form>
          </div>
        </details>
      </div>
    </header>
  );
}
