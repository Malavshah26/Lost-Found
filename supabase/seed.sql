-- LOCAL DEV ONLY (`npx supabase db reset`). Clearly fake example posts. Never run this in production.
-- Campus lists are seeded by the migration itself, since production needs them too.

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'example.finder@iimk.ac.in', '{"full_name":"Example Finder"}', now(), now()),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'example.owner@iimk.ac.in', '{"full_name":"Example Owner"}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, email, name, role) values
  ('11111111-1111-4111-8111-111111111111', 'example.finder@iimk.ac.in', 'Example Finder (fake)', 'member'),
  ('22222222-2222-4222-8222-222222222222', 'example.owner@iimk.ac.in', 'Example Owner (fake)', 'member')
on conflict (id) do nothing;

insert into public.items (kind, title, category, location, spot, event_date, description, kept_at, verify_question, reward, contact, owner_id)
values
  ('found', '[EXAMPLE] Blue Milton water bottle', 'Water bottle', 'Library', '2nd floor reading hall', current_date - 1,
   'Steel, dented near the cap.', 'Library desk', 'Ask what sticker is on it', null, 'Example contact 00000', '11111111-1111-4111-8111-111111111111'),
  ('lost', '[EXAMPLE] Black boAt earphones', 'Earphones', 'Library', 'Near the printers', current_date - 2,
   'boAt Airdopes in a black case with a scratch.', null, null, 'Treat at the canteen', 'Example contact 11111', '22222222-2222-4222-8222-222222222222'),
  ('found', '[EXAMPLE] boAt earphones case', 'Earphones', 'Library', null, current_date - 1,
   'Black case, no earbuds inside.', 'Security office (main gate)', 'Ask about the scratch', null, 'Example contact 00000', '11111111-1111-4111-8111-111111111111'),
  ('lost', '[EXAMPLE] Casio fx-991 calculator', 'Calculator or stationery', 'Classroom block', 'CR-4, back row', current_date - 3,
   'Name written on the back cover.', null, null, null, 'Example contact 11111', '22222222-2222-4222-8222-222222222222'),
  ('found', '[EXAMPLE] Grey umbrella', 'Umbrella', 'Main mess / dining hall', 'Umbrella stand', current_date,
   null, 'Mess counter', null, null, 'Example contact 00000', '11111111-1111-4111-8111-111111111111'),
  ('lost', '[EXAMPLE] Room keys on a red lanyard', 'Keys', 'Sports complex / gym', null, current_date - 5,
   'Two keys and a small bottle opener.', null, null, null, 'Example contact 11111', '22222222-2222-4222-8222-222222222222'),
  ('found', '[EXAMPLE] Spectacles in brown case', 'Spectacles', 'Auditorium', 'Row F', current_date - 2,
   null, 'With me', 'Ask the brand on the case', null, 'Example contact 00000', '11111111-1111-4111-8111-111111111111');
