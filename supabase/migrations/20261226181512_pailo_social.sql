create table public.pailo_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Pailo player' check (char_length(btrim(display_name)) between 1 and 40),
  flower_count integer not null default 0 check (flower_count >= 0),
  star_count integer not null default 0 check (star_count >= 0)
);

create table public.pailo_friends (
  id bigint generated always as identity primary key,
  sender_id uuid not null references public.pailo_profiles(id) on delete cascade,
  recipient_id uuid not null references public.pailo_profiles(id) on delete cascade,
  accepted boolean not null default false,
  check (sender_id <> recipient_id)
);
create unique index pailo_friends_unique_pair on public.pailo_friends
  (least(sender_id, recipient_id), greatest(sender_id, recipient_id));
create index pailo_friends_sender on public.pailo_friends(sender_id);
create index pailo_friends_recipient on public.pailo_friends(recipient_id);

create table public.pailo_messages (
  id bigint generated always as identity primary key,
  friendship_id bigint not null references public.pailo_friends(id) on delete cascade,
  sender_id uuid not null references public.pailo_profiles(id) on delete cascade,
  body text not null check (char_length(body) <= 1200 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now()
);
create index pailo_messages_thread on public.pailo_messages(friendship_id, id desc);
create index pailo_messages_sender on public.pailo_messages(sender_id);

create function public.pailo_preserve_reward_counts() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.flower_count := greatest(new.flower_count, old.flower_count);
  new.star_count := greatest(new.star_count, old.star_count);
  return new;
end;
$$;
revoke all on function public.pailo_preserve_reward_counts() from public, anon, authenticated;
create trigger pailo_keep_reward_counts before update on public.pailo_profiles
  for each row execute function public.pailo_preserve_reward_counts();

alter table public.pailo_profiles enable row level security;
alter table public.pailo_friends enable row level security;
alter table public.pailo_messages enable row level security;

revoke all on public.pailo_profiles, public.pailo_friends, public.pailo_messages from public, anon, authenticated;
grant select on public.pailo_profiles, public.pailo_friends, public.pailo_messages to authenticated;
grant insert (id, display_name, flower_count, star_count), update (display_name, flower_count, star_count)
  on public.pailo_profiles to authenticated;
grant insert (sender_id, recipient_id), update (accepted), delete on public.pailo_friends to authenticated;
grant insert (friendship_id, sender_id, body) on public.pailo_messages to authenticated;

create policy pailo_profiles_read on public.pailo_profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.pailo_friends f where f.accepted and (
      f.sender_id = (select auth.uid()) and f.recipient_id = pailo_profiles.id or
      f.recipient_id = (select auth.uid()) and f.sender_id = pailo_profiles.id
    )
  )
);
create policy pailo_profiles_create on public.pailo_profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy pailo_profiles_edit on public.pailo_profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy pailo_friends_read on public.pailo_friends for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy pailo_friends_request on public.pailo_friends for insert to authenticated
  with check (sender_id = (select auth.uid()) and not accepted);
create policy pailo_friends_accept on public.pailo_friends for update to authenticated
  using (recipient_id = (select auth.uid()) and not accepted)
  with check (recipient_id = (select auth.uid()) and accepted);
create policy pailo_friends_cancel on public.pailo_friends for delete to authenticated
  using (not accepted and (select auth.uid()) in (sender_id, recipient_id));

create policy pailo_messages_read on public.pailo_messages for select to authenticated using (
  exists (select 1 from public.pailo_friends f where f.id = pailo_messages.friendship_id
    and f.accepted and (select auth.uid()) in (f.sender_id, f.recipient_id))
);
create policy pailo_messages_send on public.pailo_messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and
  exists (select 1 from public.pailo_friends f where f.id = pailo_messages.friendship_id
    and f.accepted and (select auth.uid()) in (f.sender_id, f.recipient_id))
);
