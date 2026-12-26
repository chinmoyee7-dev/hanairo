create schema if not exists hanairo_private;

create table public.hanairo_players (
  id uuid primary key references public.hanairo_profiles(id) on delete cascade,
  display_name text not null
);

alter table public.hanairo_players enable row level security;
revoke all on public.hanairo_players from public, anon, authenticated;
grant select on public.hanairo_players to authenticated;
create policy hanairo_players_read on public.hanairo_players for select to authenticated
  using ((select auth.uid()) is not null and not coalesce((select auth.jwt() ->> 'is_anonymous') = 'true', false));
create index hanairo_players_display_name_id on public.hanairo_players (display_name, id);

create function hanairo_private.sync_player_directory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.hanairo_players (id, display_name)
  values (new.id, new.display_name)
  on conflict (id) do update set display_name = excluded.display_name;
  return new;
end;
$$;

revoke execute on function hanairo_private.sync_player_directory() from public, anon, authenticated;
create trigger hanairo_sync_player_directory
after insert or update of display_name on public.hanairo_profiles
for each row execute function hanairo_private.sync_player_directory();

insert into public.hanairo_players (id, display_name)
select id, display_name from public.hanairo_profiles
on conflict (id) do nothing;

create policy hanairo_rewards_friends_read on public.hanairo_rewards for select to authenticated
  using (exists (
    select 1 from public.hanairo_friends f
    where f.accepted and (
      f.sender_id = (select auth.uid()) and f.recipient_id = hanairo_rewards.user_id or
      f.recipient_id = (select auth.uid()) and f.sender_id = hanairo_rewards.user_id
    )
  ));
