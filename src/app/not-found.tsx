import Link from "next/link";

export default function NotFound() {
  return (
    <main className="signin">
      <div className="signin-card">
        <span className="eyebrow">404</span>
        <h1 className="signin-title" style={{ fontSize: 32 }}>
          Page not found
        </h1>
        <p className="muted">This page doesn&apos;t exist, or you don&apos;t have access to it.</p>
        <Link className="btn ink" href="/lost-found">
          Open the board
        </Link>
      </div>
    </main>
  );
}
