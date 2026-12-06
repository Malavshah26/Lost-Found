# IIMK Lost & Found: Product Spec

Owner: Junior Student Council, IIM Kozhikode (batch of 2028)
Status: Phase 0 and Phase 1 built (Next.js + Supabase). Phase 2 rate limits done; the rest of Phase 2 not started
Audience for this doc: the developer (Claude Code) and the council

---

## 1. Problem and goal

Today, lost items at IIMK are announced in scattered WhatsApp groups, so posts get buried within hours. Found items pile up at the security office, the mess counter and hostel offices, and nobody knows they're there. Owners rarely find out.

**Goal:** one searchable board where anyone on campus can post a lost or found item in under a minute. Likely matches get surfaced automatically, and the item gets back to its owner with a simple verification step.

**Success measures (first term after launch)**
- At least 60% of found posts end up marked "Returned"
- Median time from found post to return under 3 days
- Posting a report takes under 60 seconds on a phone

## 2. Users and roles

| Role | Who | Can do |
|---|---|---|
| Visitor (signed out) | Anyone with a link | See the sign-in page only. Nothing on the board is public. |
| Member | Anyone signed in with an institute email | Browse, search, post lost/found, reply to posts, edit/delete/close their own posts and replies, flag a post |
| Moderator | Student Council members, security office staff | Everything a member can do, plus: hide/remove any post or reply, resolve flags, log items handed in at a desk, mark any found item returned or archived |
| Admin | 1–2 council members | Everything a moderator can do, plus: assign roles, edit campus lists (categories, locations, kept-at places), see the stats page |

Roles are stored on `profiles.role`. The first admin is set from the `ADMIN_EMAILS` env var on first sign-in.

## 3. Features

### 3.1 Must have (Phase 1, which matches the prototype)

**Sign-in**
- Google sign-in only. Reject any email outside `ALLOWED_EMAIL_DOMAIN` with a clear message ("Use your IIMK email to sign in").
- On first sign-in, create a profile with the name and avatar from Google. Ask once for an optional phone/WhatsApp number and hostel room so it can prefill forms later.

**Board (home)**
- Summary strip with four counts: open lost reports, found items waiting, returned to owners, and found items unclaimed for 30+ days.
- Tabs: All open · Lost · Found · Returned · My posts. Each tab shows a count.
- Search box that matches all words against title, description, category, location, spot, kept-at and tag number.
- Category and location dropdown filters.
- Cards are "luggage tags": a stub with a LOST/FOUND/RETURNED label and the tag number (e.g. `LF-8K2QD`), a photo if one exists, title, category · location (spot), "Lost/Found {date} · posted {relative time}", and chips (n new replies, n replies, "At: {kept at}", "Unclaimed n days").
- Newest first.
- Live: new posts and replies appear without a refresh (Supabase Realtime).
- Empty state explains what the board is and how to post the first item, next to an example card clearly labelled "Example".

**Report form** (one form, with an "I LOST IT / I FOUND IT" toggle at the top)
| Field | Lost | Found | Rules |
|---|---|---|---|
| What is it? (title) | required | required | max 80 chars |
| Category | required | required | from the category list |
| Date lost / found | required | required | not in the future; defaults to today |
| Where (location) | required | required | from the location list |
| Spot | optional | optional | max 80, e.g. "CR-4, back row" |
| Description | optional | optional | max 500. Placeholder warns not to type card or ID numbers |
| Photo | optional | optional | image only. Resize on the client to max 1400px, JPEG ~0.82. Hint: "For found ID cards, cover the details." |
| Kept at | — | required | from the kept-at list |
| Verification question | — | optional | max 120, e.g. "Ask them the phone's wallpaper" |
| Reward | optional | — | max 60 |
| How to reach you | required | required | max 80, prefilled from profile. Note under it: "Everyone signed in can see this." |

Error messages say what to fix, e.g. "Add a short title, like 'Black Wildcraft backpack'." On save, show the toast "Posted as LF-XXXXX" and open the item's detail view.

**Item detail** (side sheet on desktop, full screen on phone; has its own URL `/lost-found/item/[ticket]`)
- Status label, title, photo, description, then facts: category, where, lost/found on, kept at, reward, posted by (name · relative time), returned (relative time).
- Contact box with the poster's contact and a Copy button. For found items, also show "Finder will check: {verification question}".
- Poster's actions: "I got it back" (lost) or "Returned to owner" (found), Reopen, Edit, Delete. Delete asks for confirmation in the page itself (no browser `confirm()`).
- Moderators also see "Remove (moderator)".
- **Possible matches** box for open items (see §6).
- **Replies**: list with name, type ("says it's theirs" / "has found or seen it"), relative time, note and contact with a Copy button. Authors can withdraw their own reply; moderators can remove any.
- Reply form for anyone except the poster while the item is open. On a found item the button says "It's mine" and the placeholder asks for identifying details. On a lost item the button says "I found it" and the placeholder asks where it was seen.
- Footer: "Share this post: copy the link or quote tag LF-XXXXX in your section group."

**My posts badge**: the poster sees "n new" on their card when replies have arrived since they last opened the item.

**How returns work** section at the bottom of the board, with three short blocks: Lost something? / Found something? / Before handing over (copy from the prototype).

### 3.2 Should have (Phase 2)

- **Notifications** by email (Resend or Supabase SMTP), each with a link to the item:
  - Someone replies to your post
  - A new post scores as a likely match for your open post
  - Your found post hits 30 days unclaimed ("Hand it to security or mark it returned")
- **Contact privacy setting** per post: "Show my number to signed-in users" (default) or "Hide my number, reply in app only". If hidden, the poster sees the replier's contact, but repliers never see the poster's number until the poster replies back.
- **Flag a post** (spam, inappropriate, contains personal ID details). Moderators get a queue at `/lost-found/moderate`.
- **Desk mode** for moderators and security staff: a quick "Log handed-in item" form where kept-at defaults to their desk. The finder can stay unnamed ("Handed in at main gate").
- **Lifecycle**: found items unclaimed for 90 days move to `archived` with a reason (donated / disposed / with security). Lost items with no activity for 60 days ask the poster "Still looking?" by email and archive if there's no answer within 7 days.
- **Stats page** for admins: posts per week, return rate, median days to return, top locations and categories (for the council's report to the institute).

### 3.3 Could have (Phase 3)

- Installable PWA with web push notifications instead of email
- "Similar items" text matching with Postgres full-text search (tsvector), replacing the simple keyword overlap
- QR stickers: print an owner tag with a QR code that opens a "found this? message the owner" page
- Hindi/Malayalam UI strings
- Merge into the wider campus app shell (carpool, washing machines, bus, mess)

### 3.4 Out of scope
- Payments or rewards handled in the app
- Chat with read receipts or typing indicators (replies are enough)
- Native iOS/Android apps

## 4. Data model (Postgres / Supabase)

```sql
create type item_kind as enum ('lost','found');
create type item_status as enum ('open','returned','archived','removed');
create type user_role as enum ('member','moderator','admin');
create type response_type as enum ('mine','seen');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  name text not null,
  avatar_url text,
  phone text,              -- optional, used to prefill "how to reach you"
  hostel_room text,
  role user_role not null default 'member',
  created_at timestamptz not null default now()
);

create table items (
  id uuid primary key default gen_random_uuid(),
  ticket text not null unique,          -- 'LF-' + 5 uppercase base36 chars, generated server-side, retry on collision
  kind item_kind not null,
  status item_status not null default 'open',
  title text not null check (char_length(title) between 1 and 80),
  category text not null,
  location text not null,
  spot text check (char_length(spot) <= 80),
  event_date date not null check (event_date <= current_date),
  description text check (char_length(description) <= 500),
  photo_path text,                      -- Supabase Storage path in bucket 'item-photos'
  kept_at text,                         -- required when kind = 'found'
  verify_question text,                 -- found only
  reward text,                          -- lost only
  contact text not null,
  hide_contact boolean not null default false,   -- Phase 2
  owner_id uuid not null references profiles(id),
  logged_by_desk boolean not null default false,  -- Phase 2 desk mode
  archived_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint found_needs_kept_at check (kind <> 'found' or kept_at is not null)
);
create index on items (status, kind, created_at desc);

create table responses (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  author_id uuid not null references profiles(id),
  type response_type not null,          -- 'mine' on found items, 'seen' on lost items
  note text not null check (char_length(note) between 1 and 400),
  contact text not null check (char_length(contact) <= 80),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);

create table item_reads (                -- powers the "n new replies" badge
  item_id uuid references items(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

create table flags (                     -- Phase 2
  id uuid primary key default gen_random_uuid(),
  item_id uuid references items(id) on delete cascade,
  response_id uuid references responses(id) on delete cascade,
  reporter_id uuid not null references profiles(id),
  reason text not null,
  resolved_by uuid references profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table campus_lists (              -- editable by admins; seeded from §10
  list text not null check (list in ('category','location','kept_at')),
  value text not null,
  sort int not null default 0,
  active boolean not null default true,
  primary key (list, value)
);
```

### Row Level Security
- `profiles`: any signed-in user can read `id, name, avatar_url`. Only the user can read or update their own `phone` and `hostel_room` (use a view or column grants). Only admins can change `role`.
- `items`: signed-in users read rows where `status <> 'removed'`. Insert only with `owner_id = auth.uid()`. The owner can update and delete their own rows. Moderators and admins can update any row's `status` and `archived_reason`.
- `responses`: signed-in users read rows where `removed_at is null`. Insert only with `author_id = auth.uid()`, only when the item is `open`, and never on your own item. The author can delete their own; moderators can set `removed_at`.
- Storage bucket `item-photos`: signed-in read. Write only to `{auth.uid()}/...`. The owner can delete their own; moderators can delete any. Bucket is not public.
- Phase 2 contact privacy: when `hide_contact = true`, serve `contact` through a security-definer function that returns it only to the owner and to users the owner has replied to.

## 5. Privacy and safety rules
- Only signed-in institute accounts can see anything. No public pages except sign-in.
- Show a contact only to signed-in users. Never put it in page titles, URLs, Open Graph tags or logs.
- Warn about ID details in two places: the description placeholder and the photo hint.
- Deleting a post deletes its photo from Storage.
- Valuables (phones, laptops, wallets, ID cards): the "Found something?" guidance asks finders to hand them to the security office at the main gate if they can't hold them safely.
- Rate limit: max 10 posts and 30 replies per user per day (Postgres function or middleware).

## 6. Matching algorithm (port exactly from the prototype, Phase 1)

For an open item X, candidates are open items of the **opposite kind**. Score each candidate C:
- +3 if same category
- +2 if same location
- +1 for each shared keyword between X's (title + description) and C's (title + description). Keywords are lowercase alphanumeric tokens longer than 2 chars, excluding the stopwords `the and with near from was has have for its this that lost found left one my our your black white`
- +1 if the two event dates are within 7 days of each other

Keep candidates with score ≥ 4, sort by score descending, and show the top 4. Run it in a Postgres function `match_items(item_id)` or in a server action. Put unit tests on the scoring.

## 7. Business rules
- Tag number: `LF-` + 5 uppercase base36 characters. Unique, generated on the server, and it never changes.
- "Unclaimed n days" shows only on open found items 30+ days old.
- When status becomes `returned`, set `resolved_at`. Reopen clears it.
- Replies are only allowed on open items, and not on your own item.
- Removed items return 404 to members. Moderators can still see them in the moderation view.
- Relative times: "just now", "n min ago", "n h ago", "yesterday", "n days ago". Dates show as "6 Dec", adding the year only if it's not the current year (en-IN).

## 8. Screens and routes
| Route | Screen |
|---|---|
| `/` | Campus app home. For now it redirects to `/lost-found` |
| `/sign-in` | Google sign-in, domain notice |
| `/lost-found` | Board |
| `/lost-found/new?kind=lost\|found` | Report form (sheet over the board on desktop, full page on phone) |
| `/lost-found/item/[ticket]` | Item detail |
| `/lost-found/item/[ticket]/edit` | Edit form |
| `/lost-found/mine` | My posts (same as the tab, linkable) |
| `/lost-found/moderate` | Flags queue + desk mode (moderators) |
| `/lost-found/stats` | Stats (admins) |
| `/settings` | Profile: phone, hostel room |
| `/admin/lists`, `/admin/roles` | Admin |

## 9. Design

Copy the look from `prototype/index.html`: a campus noticeboard of luggage-style tags.

**Fonts** (Google Fonts via `next/font`): Archivo (display, condensed widths 75–88%, weights 700–800), Public Sans (body, 400–600), IBM Plex Mono (tag numbers, counts, tabular numbers).

**Color tokens**
| Token | Light | Dark |
|---|---|---|
| bg | #F1F3EE | #111613 |
| surface | #FFFFFF | #19201B |
| surface-2 | #E7EBE3 | #222A24 |
| ink | #16201A | #E6ECE4 |
| muted | #58645B | #9BA69D |
| line | #D1D8CC | #2F3932 |
| lost | #AE3F28 | #E4805F |
| lost-soft | #F5E1D9 | #3A231B |
| found | #1D6B59 | #5FC3A6 |
| found-soft | #D6EBE3 | #16322A |
| done | #69736A | #9AA39A |
| done-soft | #E2E6DF | #262D28 |
| warn | #8A5A00 | #E2B24F |
| warn-soft | #F6EBD2 | #3A2E14 |

Follow the system light/dark setting.

**Components**
- Tag card: 14px radius, 1px line border, a stub row with a dashed bottom border, a kind label (condensed caps, letter-spacing .14em, soft background), the tag number in mono, and a small "eyelet" circle. Photo at 4:3. It lifts 2px on hover (none with reduced motion).
- Buttons: 10px radius, min height 42px. Lost = solid lost color, Found = solid found color, primary = ink.
- Segmented tabs with counts. Toggle for LOST/FOUND in the form.
- Side sheet max 560px wide on desktop, full width on phone. Esc and clicking the backdrop close it.
- Toast at the bottom center.
- Mobile: 16px side gutters, a single-column grid under ~540px, and no horizontal scroll.

**Copy tone**: plain and direct. Buttons say what they do ("Post to board", "It's mine", "Returned to owner"). Error messages say how to fix the problem.

**Accessibility**: visible focus rings, labels on every input, `aria-pressed` on toggles and tabs, a polite live region on the board, 4.5:1 contrast.

## 10. Config and seed data

**Env vars**
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only
ALLOWED_EMAIL_DOMAIN=iimk.ac.in   # CONFIRM the exact student/staff domains before launch
ADMIN_EMAILS=                     # comma separated
RESEND_API_KEY=                   # Phase 2
APP_URL=
```

**Seed lists** (from the prototype. The council should check location names against real campus names before launch.)

- Categories: Phone · Laptop or tablet · Charger or cable · Earphones · ID card · Wallet or purse · Keys · Bag or backpack · Water bottle · Books or notes · Clothing · Spectacles · Watch or jewellery · Umbrella · Sports gear · Calculator or stationery · Other
- Locations: Classroom block · Library · Computer centre · Main mess / dining hall · Hostel · Student Activity Centre · Sports complex / gym · Swimming pool · Amphitheatre · Auditorium · Admin block · Faculty block · Main gate / security · Campus shuttle or bus · Parking area · Canteen / shops · Other
- Kept at: With me · Security office (main gate) · Hostel office · Mess counter · PGP office · Library desk · Other

Seed 6–8 clearly fake example items only in the **local dev** seed, never in production.

## 11. Build phases

**Phase 0 – Setup**
- Scaffold Next.js + TS + Tailwind, add Supabase, write migrations for §4 with RLS, seed lists, set up Google auth with the domain check, layout shell with a nav that has room for future modules.
- Done when: an IIMK account can sign in, a Gmail account is rejected, and `db reset` works.

**Phase 1 – Prototype parity (MVP)**
- Board, filters, search, report form with photo upload, detail sheet, replies, matches, close/reopen/edit/delete, badges, realtime, empty state, moderator remove.
- Done when: every Phase 1 acceptance test in §12 passes on a phone-size viewport.

**Phase 2 – Launch-ready**
- Email notifications, contact privacy, flags and moderation queue, desk mode, lifecycle jobs (Supabase cron / Edge Function), stats, rate limits.
- Done when: the council can run it for a week with security staff logging items at the desk.

**Phase 3 – Grow**
- PWA + push, full-text matching, QR owner tags, then the next campus modules.

## 12. Acceptance tests (Phase 1)
1. A non-institute Google account sees "Use your IIMK email to sign in" and can't reach `/lost-found`.
2. Posting a found item without "Kept at" shows "Say where the item is kept now." and doesn't save.
3. A date after today is rejected.
4. After posting, a toast shows the tag number, the detail opens, and the card appears on another signed-in browser within 5 seconds without a refresh.
5. A lost "Black boAt earphones" and a found "boAt earphones case", both in category Earphones, at Library, in the same week, show each other under Possible matches.
6. User B replies "It's mine" on A's found item. A sees a "1 new" chip on the card, and the chip clears after A opens the item.
7. A can't reply to their own item. Nobody can reply once it's Returned.
8. "Returned to owner" moves the item to the Returned tab and updates the counts.
9. Deleting a post with a photo removes the file from Storage.
10. Member B can't edit or delete A's post through the API (RLS test). A moderator can remove it.
11. Search "earphones library" finds an item whose title has "earphones" and location is Library.
12. At 380px width there's no horizontal scroll, and the sheet goes full screen.

## 13. Open questions for the council
- Exact email domain(s) for students, PhD scholars, faculty and staff?
- Will the security office use desk mode? Who is the contact there?
- Official names for campus buildings and hostels for the location list
- Where to host long-term: the council's own Vercel/Supabase account, or institute IT servers?
- Does the institute need data-retention rules (e.g. delete returned posts after a term)?

## Progress checklist
- [x] Phase 0
- [x] Phase 1 (code complete; acceptance tests 1, 4, 6, 8, 9 need a live Supabase project to verify)
- [ ] Phase 2 (rate limits and the flags table are done; notifications, contact privacy, flags UI, desk mode, lifecycle jobs and stats are not)
- [ ] Phase 3

## Implementation notes
- Phone and hostel room stay on `profiles`, hidden from other members with column grants; read your own through `get_my_profile()`.
- Moderator removal sets `status = 'removed'`; owners delete for real (the photo is deleted too).
- Matching runs in the browser over the loaded board (`src/lib/lost-found/matching.ts`), with unit tests.
- `ALLOWED_EMAIL_DOMAIN` accepts a comma-separated list, and subdomains of each domain are allowed.
