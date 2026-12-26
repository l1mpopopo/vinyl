-- Run this in the Supabase SQL editor after pasting the project URL and publishable key.
-- Do not put secret keys in the app.

create table if not exists public.listens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  release_id integer not null,
  title text not null,
  artist text not null default '',
  date date not null,
  rating integer not null check (rating >= 1 and rating <= 10),
  note text not null default '',
  unique (user_id, release_id)
);

alter table public.listens enable row level security;

create policy "Users read own listens"
  on public.listens for select
  using (auth.uid() = user_id);

create policy "Users insert own listens"
  on public.listens for insert
  with check (auth.uid() = user_id);

create policy "Users update own listens"
  on public.listens for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on table public.listens to authenticated;
