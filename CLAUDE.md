# IIMK Campus App: Lost & Found module

## What this is
A lost-and-found web app for IIM Kozhikode students, staff and the security office. It is the first module of a planned Student Council campus app. Later modules are carpool matching, a washing machine tracker, the bus schedule and the mess menu. Build Lost & Found so those modules can sit next to it without a rewrite. That means shared auth, a shared user profile, a shared layout and nav, and each module in its own route group and folder.

The full product spec is in `docs/SPEC.md`. Read it before you write code, and treat it as the source of truth for features, data model, rules and design.

`prototype/index.html` is a working single-file prototype of the same app. It was built as a claude.ai artifact, so it uses `window.claude` for storage. Use it as the reference for UI, copy, layout, design tokens and the matching algorithm. Don't port its storage code. Replace it with the real backend below.

## Stack (unless the owner says otherwise)
- Next.js (App Router) + TypeScript, styled with Tailwind using the tokens in SPEC §9
- Supabase for Postgres, Auth (Google OAuth limited to the institute email domain), Storage (photos), Realtime (live board) and Row Level Security
- Hosted on Vercel; Supabase free tier is enough to start
- Zod for validating form input on the server
- Vitest for unit tests, Playwright for one end-to-end happy path

## Working rules
- Every table has RLS turned on. Access rules live in SQL migrations under `supabase/migrations`, never only in the UI.
- Don't hardcode the email domain, admin emails or campus lists. They go in env vars or a seed/config file (see SPEC §10).
- Phone numbers and contact details are personal data. Never log them, and show them only as SPEC §5 allows.
- The app must be mobile-first. Most people will open it on a phone from a WhatsApp link.
- Build in the phases in SPEC §11. Finish and demo each phase before starting the next.
- After each phase, update the checklist at the end of `docs/SPEC.md`.

## Commands
- `npm run dev` starts the dev server
- `npm test` runs unit tests and the RLS tests (the real migration in PGlite, `tests/db.test.ts`)
- `npm run build`, `npm run lint`, `npm run typecheck`
- `npx supabase db reset` reapplies migrations and seed locally (needs Docker and `npx supabase start`)

## Where things are
- Module code: `src/modules/lost-found/`; routes: `src/app/(app)/lost-found/` (the board is mounted in `layout.tsx`, pages are empty so URLs resolve)
- Shared shell and nav: `src/components/AppShell.tsx`, `src/app/(app)/layout.tsx`
- Auth: `src/proxy.ts`, `src/app/auth/callback/route.ts` (domain check + profile creation)
- Schema and access rules: `supabase/migrations/`
- This is Next.js 16: read `AGENTS.md` and `node_modules/next/dist/docs/` before changing framework code (`middleware` is now `proxy`).
