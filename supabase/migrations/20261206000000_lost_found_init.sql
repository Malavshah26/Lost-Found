-- IIMK Campus App: shared profiles + Lost & Found module (SPEC §4, §5, §7)
-- Every table has RLS on. Access rules live here, not only in the UI.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.item_kind as enum ('lost', 'found');
create type public.item_status as enum ('open', 'returned', 'archived', 'removed');
create type public.user_role as enum ('member', 'moderator', 'admin');
create type public.response_type as enum ('mine', 'seen');

-- ---------------------------------------------------------------------------
-- Profiles (shared by every campus module)
-- Rows are created by the server after it checks the email domain
-- (src/app/auth/callback/route.ts, using the service role). Users cannot insert.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null unique,
  name text not null,
  avatar_url text,
  phone text check (char_length(phone) <= 40),          -- private: owner only
  hostel_room text check (char_length(hostel_room) <= 40), -- private: owner only
  role public.user_role not null default 'member',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Role helpers. security definer so they can read profiles without recursing
-- into profiles' own RLS.
-- ---------------------------------------------------------------------------
create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = auth.uid()) $$;

create or replace function public.is_moderator()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_role() in ('moderator', 'admin'), false) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_role() = 'admin', false) $$;

create or replace function public.ist_today()
returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

alter table public.profiles enable row level security;

create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member());
create policy "users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Column grants: everyone signed in sees id, name, avatar and role only.
-- Email, phone and hostel room are read through get_my_profile() / admin functions.
revoke all on public.profiles from anon, authenticated;
grant select (id, name, avatar_url, role) on public.profiles to authenticated;
grant update (name, phone, hostel_room) on public.profiles to authenticated;

create or replace function public.get_my_profile()
returns table (id uuid, email text, name text, avatar_url text, phone text, hostel_room text, role public.user_role)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.email, p.name, p.avatar_url, p.phone, p.hostel_room, p.role
  from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.admin_list_profiles()
returns table (id uuid, email text, name text, role public.user_role, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can list accounts' using errcode = '42501';
  end if;
  return query select p.id, p.email, p.name, p.role, p.created_at from public.profiles p order by p.name;
end $$;

create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'You can''t change your own role' using errcode = '42501';
  end if;
  update public.profiles set role = new_role where id = target;
end $$;

-- ---------------------------------------------------------------------------
-- Campus lists (categories, locations, kept-at places). Admin-editable.
-- ---------------------------------------------------------------------------
create table public.campus_lists (
  list text not null check (list in ('category', 'location', 'kept_at')),
  value text not null check (char_length(value) between 1 and 60),
  sort int not null default 0,
  active boolean not null default true,
  primary key (list, value)
);
alter table public.campus_lists enable row level security;
create policy "signed-in read lists" on public.campus_lists
  for select to authenticated using (true);
create policy "admins insert lists" on public.campus_lists
  for insert to authenticated with check (public.is_admin());
create policy "admins update lists" on public.campus_lists
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete lists" on public.campus_lists
  for delete to authenticated using (public.is_admin());
revoke all on public.campus_lists from anon;

-- Seed lists (SPEC §10). The council should check names against real campus names.
insert into public.campus_lists (list, value, sort)
select 'category', v, ord from unnest(array[
  'Phone','Laptop or tablet','Charger or cable','Earphones','ID card','Wallet or purse','Keys',
  'Bag or backpack','Water bottle','Books or notes','Clothing','Spectacles','Watch or jewellery',
  'Umbrella','Sports gear','Calculator or stationery','Other'
]) with ordinality as t(v, ord);

insert into public.campus_lists (list, value, sort)
select 'location', v, ord from unnest(array[
  'Classroom block','Library','Computer centre','Main mess / dining hall','Hostel',
  'Student Activity Centre','Sports complex / gym','Swimming pool','Amphitheatre','Auditorium',
  'Admin block','Faculty block','Main gate / security','Campus shuttle or bus','Parking area',
  'Canteen / shops','Other'
]) with ordinality as t(v, ord);

insert into public.campus_lists (list, value, sort)
select 'kept_at', v, ord from unnest(array[
  'With me','Security office (main gate)','Hostel office','Mess counter','PGP office','Library desk','Other'
]) with ordinality as t(v, ord);

create or replace function public.in_campus_list(which text, val text)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.campus_lists where list = which and value = val and active) $$;

-- ---------------------------------------------------------------------------
-- Items
-- ---------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  ticket text not null unique check (ticket ~ '^LF-[0-9A-Z]{5}$'),  -- set by trigger, never changes
  kind public.item_kind not null,
  status public.item_status not null default 'open',
  title text not null check (char_length(title) between 1 and 80),
  category text not null,
  location text not null,
  spot text check (char_length(spot) <= 80),
  event_date date not null,                 -- "not in the future" is checked by trigger (IST)
  description text check (char_length(description) <= 500),
  photo_path text check (char_length(photo_path) <= 200),
  kept_at text,
  verify_question text check (char_length(verify_question) <= 120),
  reward text check (char_length(reward) <= 60),
  contact text not null check (char_length(contact) between 1 and 80),
  hide_contact boolean not null default false,     -- Phase 2
  owner_id uuid not null references public.profiles(id),
  logged_by_desk boolean not null default false,   -- Phase 2 desk mode
  archived_reason text check (char_length(archived_reason) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint found_needs_kept_at check (kind <> 'found' or kept_at is not null)
);
create index items_board_idx on public.items (status, kind, created_at desc);
create index items_owner_idx on public.items (owner_id, created_at desc);

-- 'LF-' + 5 uppercase base36 characters, retried until unused.
create or replace function public.generate_ticket()
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  chars constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  t text;
  b bytea;
begin
  loop
    -- bytes from a v4 UUID (the first 5 bytes are fully random); no extension needed
    b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    t := 'LF-';
    for i in 0..4 loop
      t := t || substr(chars, 1 + (get_byte(b, i) % 36), 1);
    end loop;
    exit when not exists (select 1 from public.items where ticket = t);
  end loop;
  return t;
end $$;

create or replace function public.items_before_write()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  is_mod boolean := public.is_moderator();
begin
  if tg_op = 'INSERT' then
    new.ticket := public.generate_ticket();
    new.status := 'open';
    new.resolved_at := null;
    new.archived_reason := null;
    new.created_at := now();
    if not is_mod then new.logged_by_desk := false; end if;
    -- Rate limit (SPEC §5): 10 posts per user per day.
    if uid is not null and (
      select count(*) from public.items i where i.owner_id = new.owner_id and i.created_at > now() - interval '24 hours'
    ) >= 10 then
      raise exception 'rate_limit: You can post up to 10 reports a day. Try again tomorrow.' using errcode = 'P0001';
    end if;
  else
    -- Fields that never change
    if new.ticket is distinct from old.ticket or new.owner_id is distinct from old.owner_id
       or new.created_at is distinct from old.created_at or new.id is distinct from old.id then
      raise exception 'The tag number, owner and post time can''t be changed' using errcode = '42501';
    end if;

    if uid is not null and uid is distinct from old.owner_id then
      -- A moderator acting on someone else's post may change only status / archived_reason.
      if not is_mod then
        raise exception 'You can only edit your own posts' using errcode = '42501';
      end if;
      if (new.kind, new.title, new.category, new.location, new.spot, new.event_date, new.description,
          new.photo_path, new.kept_at, new.verify_question, new.reward, new.contact, new.hide_contact,
          new.logged_by_desk)
         is distinct from
         (old.kind, old.title, old.category, old.location, old.spot, old.event_date, old.description,
          old.photo_path, old.kept_at, old.verify_question, old.reward, old.contact, old.hide_contact,
          old.logged_by_desk) then
        raise exception 'Moderators can only change the status of someone else''s post' using errcode = '42501';
      end if;
    elsif uid is not null and not is_mod then
      -- The owner may move between open and returned only. Removed / archived are moderator states.
      if old.status in ('removed', 'archived') and new.status is distinct from old.status then
        raise exception 'This post was closed by a moderator' using errcode = '42501';
      end if;
      if new.status in ('removed', 'archived') and new.status is distinct from old.status then
        raise exception 'Only moderators can remove or archive posts' using errcode = '42501';
      end if;
      new.archived_reason := old.archived_reason;
    end if;

    if new.status is distinct from old.status then
      new.resolved_at := case when new.status = 'returned' then now() when new.status = 'open' then null else old.resolved_at end;
    end if;
    new.updated_at := now();
  end if;

  -- Validation (only for values being set, so retiring a list value doesn't block old posts)
  if tg_op = 'INSERT' or new.event_date is distinct from old.event_date then
    if new.event_date > public.ist_today() then
      raise exception 'future_date: The date can''t be in the future.' using errcode = '23514';
    end if;
  end if;
  if (tg_op = 'INSERT' or new.category is distinct from old.category) and not public.in_campus_list('category', new.category) then
    raise exception 'bad_list: Choose a category from the list.' using errcode = '23514';
  end if;
  if (tg_op = 'INSERT' or new.location is distinct from old.location) and not public.in_campus_list('location', new.location) then
    raise exception 'bad_list: Choose a location from the list.' using errcode = '23514';
  end if;

  if new.kind = 'found' then
    new.reward := null;
    if (tg_op = 'INSERT' or new.kept_at is distinct from old.kept_at) and new.kept_at is not null
       and not public.in_campus_list('kept_at', new.kept_at) then
      raise exception 'bad_list: Choose where the item is kept from the list.' using errcode = '23514';
    end if;
  else
    new.kept_at := null;
    new.verify_question := null;
  end if;
  return new;
end $$;

create trigger items_before_write
  before insert or update on public.items
  for each row execute function public.items_before_write();

alter table public.items enable row level security;

create policy "members read visible items" on public.items
  for select to authenticated
  using (public.is_member() and (status <> 'removed' or public.is_moderator() or owner_id = auth.uid()));
create policy "members insert own items" on public.items
  for insert to authenticated
  with check (public.is_member() and owner_id = auth.uid());
create policy "owners and moderators update items" on public.items
  for update to authenticated
  using (owner_id = auth.uid() or public.is_moderator())
  with check (owner_id = auth.uid() or public.is_moderator());
create policy "owners delete own items" on public.items
  for delete to authenticated
  using (owner_id = auth.uid());
revoke all on public.items from anon;

-- ---------------------------------------------------------------------------
-- Responses (replies)
-- ---------------------------------------------------------------------------
create table public.responses (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  type public.response_type not null,
  note text not null check (char_length(note) between 1 and 400),
  contact text not null check (char_length(contact) between 1 and 80),
  created_at timestamptz not null default now(),
  removed_at timestamptz
);
create index responses_item_idx on public.responses (item_id, created_at);

create or replace function public.responses_before_write()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  k public.item_kind;
begin
  if tg_op = 'INSERT' then
    select kind into k from public.items where id = new.item_id;
    new.type := case when k = 'found' then 'mine'::public.response_type else 'seen'::public.response_type end;
    new.created_at := now();
    new.removed_at := null;
    if auth.uid() is not null and (
      select count(*) from public.responses r where r.author_id = new.author_id and r.created_at > now() - interval '24 hours'
    ) >= 30 then
      raise exception 'rate_limit: You can send up to 30 replies a day. Try again tomorrow.' using errcode = 'P0001';
    end if;
  else
    if auth.uid() is not null and not public.is_moderator() then
      raise exception 'Only moderators can change replies' using errcode = '42501';
    end if;
    if (new.id, new.item_id, new.author_id, new.type, new.note, new.contact, new.created_at)
       is distinct from (old.id, old.item_id, old.author_id, old.type, old.note, old.contact, old.created_at) then
      raise exception 'Replies can''t be edited, only removed' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger responses_before_write
  before insert or update on public.responses
  for each row execute function public.responses_before_write();

alter table public.responses enable row level security;

create policy "members read replies" on public.responses
  for select to authenticated
  using (
    public.is_member()
    and (removed_at is null or public.is_moderator())
    and exists (select 1 from public.items i where i.id = responses.item_id)   -- item visible to this user
  );
create policy "members reply to open items of others" on public.responses
  for insert to authenticated
  with check (
    public.is_member()
    and author_id = auth.uid()
    and exists (select 1 from public.items i where i.id = responses.item_id and i.status = 'open' and i.owner_id <> auth.uid())
  );
create policy "authors delete own replies" on public.responses
  for delete to authenticated using (author_id = auth.uid());
create policy "moderators remove replies" on public.responses
  for update to authenticated using (public.is_moderator()) with check (public.is_moderator());
revoke all on public.responses from anon;

-- ---------------------------------------------------------------------------
-- Item reads (powers the "n new" badge)
-- ---------------------------------------------------------------------------
create table public.item_reads (
  item_id uuid references public.items(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
alter table public.item_reads enable row level security;
create policy "own reads select" on public.item_reads
  for select to authenticated using (user_id = auth.uid());
create policy "own reads insert" on public.item_reads
  for insert to authenticated with check (user_id = auth.uid() and public.is_member());
create policy "own reads update" on public.item_reads
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.item_reads from anon;

create or replace function public.mark_item_seen(p_item uuid)
returns void
language sql security invoker set search_path = ''
as $$
  insert into public.item_reads (item_id, user_id, last_seen_at)
  values (p_item, auth.uid(), now())
  on conflict (item_id, user_id) do update set last_seen_at = excluded.last_seen_at
$$;

-- ---------------------------------------------------------------------------
-- Flags (Phase 2: table and rules ready, UI later)
-- ---------------------------------------------------------------------------
create table public.flags (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items(id) on delete cascade,
  response_id uuid references public.responses(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id),
  reason text not null check (char_length(reason) between 1 and 300),
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint flag_target check (item_id is not null or response_id is not null)
);
alter table public.flags enable row level security;
create policy "members flag" on public.flags
  for insert to authenticated with check (public.is_member() and reporter_id = auth.uid());
create policy "moderators read flags" on public.flags
  for select to authenticated using (public.is_moderator() or reporter_id = auth.uid());
create policy "moderators resolve flags" on public.flags
  for update to authenticated using (public.is_moderator()) with check (public.is_moderator());
revoke all on public.flags from anon;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing for anon.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.my_role(), public.is_member(), public.is_moderator(), public.is_admin(), public.ist_today(),
  public.get_my_profile(), public.admin_list_profiles(), public.set_user_role(uuid, public.user_role),
  public.in_campus_list(text, text), public.mark_item_seen(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for item photos (SPEC §4 "Storage bucket item-photos")
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', false, 6291456, array['image/*'])
on conflict (id) do nothing;

create policy "members read item photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'item-photos' and public.is_member());
create policy "members upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'item-photos' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owners and moderators delete photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'item-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_moderator()));

-- ---------------------------------------------------------------------------
-- Realtime: live board
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.items, public.responses;
