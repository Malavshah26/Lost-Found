# IIMK Campus App · Lost & Found

A lost-and-found board for IIM Kozhikode. Only accounts on the institute email domain can sign in. It is the first module of a campus app; carpool, washing machines, bus and mess modules can sit next to it later.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) on Vercel · Supabase for Postgres, Google sign-in, photo storage and realtime · Zod · Vitest.

**What's built (SPEC Phase 0 + Phase 1):** Google sign-in limited to `ALLOWED_EMAIL_DOMAIN`, the board (counts, tabs, search, filters, live updates), the report form with photo upload, the item sheet with its own URL, replies, possible matches, the "n new" badge, close/reopen/edit/delete, moderator remove, settings (phone and hostel room), and an admin roles page. It also has the per-user rate limits (10 posts and 30 replies a day). The rest of Phase 2 is still to build: email notifications, flags UI, desk mode, lifecycle jobs and stats.

---

## 1. Set up Supabase (about 10 minutes)

1. Create a free project at <https://supabase.com/dashboard>. Pick the **Mumbai (ap-south-1)** region.
2. Create the database tables. Use **one** of these two ways:
   - **SQL editor (easiest).** Open *SQL Editor → New query*, paste the whole of `supabase/migrations/20261206000000_lost_found_init.sql`, and click **Run**. It creates the tables, security rules, campus lists, the `item-photos` bucket and realtime.
   - **CLI.** In this folder, run:
     ```powershell
     npx supabase login
     ```
     ```powershell
     npx supabase link --project-ref YOUR-PROJECT-REF
     ```
     ```powershell
     npx supabase db push
     ```
   Don't run `supabase/seed.sql` on the real project. It holds fake example posts for local development only.
3. Copy the keys from *Project Settings → API Keys*:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` / secret key → `SUPABASE_SERVICE_ROLE_KEY`. This one is secret: put it only in `.env.local` and Vercel, never in chat or git.

## 2. Set up Google sign-in (about 10 minutes)

1. Go to <https://console.cloud.google.com/>, create a project, then open **APIs & Services → OAuth consent screen**.
   - If you create the project while signed in with an IIMK Google Workspace account, choose **Internal**. Google will then show the app only to IIMK accounts, which adds a second lock on top of the app's own domain check.
   - Otherwise choose **External** and add the app name, support email and `supabase.co` as an authorised domain.
2. Go to **Credentials → Create credentials → OAuth client ID → Web application**.
   - **Authorised JavaScript origins:** `https://YOUR-APP.vercel.app` and `http://localhost:3000`
   - **Authorised redirect URIs:** `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`. This is Supabase's callback, not the app's. Supabase shows it on the Google provider page.
3. In Supabase, open **Authentication → Sign In / Providers → Google**. Turn it on and paste the Google **Client ID** and **Client secret**.
4. In Supabase, open **Authentication → URL Configuration**:
   - **Site URL:** `https://YOUR-APP.vercel.app`
   - **Redirect URLs:** add `https://YOUR-APP.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`, and for Vercel preview deployments `https://*-YOUR-VERCEL-TEAM.vercel.app/auth/callback`.
   - Leave "Allow new users to sign up" **on**. The app deletes any account outside the allowed domain straight after sign-in.

## 3. Deploy to Vercel

1. Put this folder in a GitHub repository (the folder that has `package.json` should be the repository root):
   ```powershell
   git init
   ```
   ```powershell
   git add -A
   ```
   ```powershell
   git commit -m "IIMK Lost & Found"
   ```
   Then create an empty repository on GitHub and follow its "push an existing repository" steps.
2. At <https://vercel.com/new>, import the repository. The framework is detected as Next.js, so the defaults are fine.
3. Under **Environment Variables**, add each of these for Production, Preview and Development:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | from Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | from Supabase (secret) |
   | `ALLOWED_EMAIL_DOMAIN` | `iimk.ac.in`. Comma separate if there are more, e.g. `iimk.ac.in,iimk.edu.in`. Subdomains are allowed automatically. |
   | `ADMIN_EMAILS` | your email, comma separated. These people become admins on sign-in. |
   | `APP_URL` | `https://YOUR-APP.vercel.app` |

4. Click **Deploy**. When it's live, put the real Vercel URL into the Google origins (step 2.2) and the Supabase URL configuration (step 2.4) if you used a placeholder.
5. Check it: sign in with your IIMK account (you should land on a short welcome form, then the board). Then try a Gmail account, which should be turned away with "Use your IIMK email to sign in."

After you change an env var on Vercel, redeploy so it takes effect.

## 4. Run it on your computer

```powershell
copy .env.example .env.local
```
Fill in `.env.local` with the same values, then:
```powershell
npm install
```
```powershell
npm run dev
```
Open <http://localhost:3000>.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit tests plus a database test that runs the real migration in an in-memory Postgres and checks the security rules |
| `npm run build` | Production build |
| `npm run lint` / `npm run typecheck` | Checks |
| `npx supabase start` then `npx supabase db reset` | Optional fully local Supabase with fake example posts. Needs Docker; put Google keys in `supabase/.env`, see `supabase/.env.example`. |

## Roles

- **Member:** anyone signed in with an institute email.
- **Moderator:** can remove any post or reply. Give this role to council members and security office staff.
- **Admin:** can also change roles at `/admin/roles`. The first admins come from `ADMIN_EMAILS`.

Campus lists (categories, locations, kept-at places) are in the `campus_lists` table. Edit them in Supabase's Table Editor; set `active = false` to retire a value without breaking old posts.

## How it's put together

```
src/
  proxy.ts                         session refresh + redirect signed-out visitors to /sign-in
  app/sign-in, app/auth/*          Google sign-in, domain check, profile creation, sign-out
  app/(app)/layout.tsx             shared shell for every campus module (auth + nav)
  app/(app)/lost-found/            routes from SPEC §8; the board lives in layout.tsx
  app/(app)/settings, admin/roles  profile and roles
  modules/lost-found/              board, form, item sheet, server actions
  lib/lost-found/                  matching (SPEC §6), formatting, validation
supabase/migrations/               schema, row-level security, storage, realtime
tests/                             Vitest unit tests + RLS tests (PGlite)
docs/SPEC.md, prototype/           product spec and the original prototype
```

Security lives in the database, not just the UI. Every table has row-level security, and triggers enforce the rules: tag numbers are generated by the server and never change, members can only edit their own posts, moderators can only change status, nobody can reply to their own or a closed post, dates can't be in the future, and the rate limits apply. People's email, phone and hostel room are hidden from other members.

## Before launch (SPEC §13)

- Confirm the exact email domain(s) for students, PhD scholars, faculty and staff, and set `ALLOWED_EMAIL_DOMAIN`.
- Check the location names against real campus names (`campus_lists`).
- Decide who will be moderators, including the security office contact.
