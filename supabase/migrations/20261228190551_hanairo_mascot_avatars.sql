alter table public.hanairo_profiles
  add column mascot_type text check (mascot_type in ('bunny', 'dog', 'cat', 'panda'));

alter table public.hanairo_players
  add column mascot_type text check (mascot_type in ('bunny', 'dog', 'cat', 'panda'));

grant update (mascot_type) on public.hanairo_profiles to authenticated;

create or replace function hanairo_private.sync_player_directory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.hanairo_players (id, display_name, mascot_type)
  values (new.id, new.display_name, new.mascot_type)
  on conflict (id) do update set
    display_name = excluded.display_name,
    mascot_type = excluded.mascot_type;
  return new;
end;
$$;

create or replace trigger hanairo_sync_player_directory
after insert or update of display_name, mascot_type on public.hanairo_profiles
for each row execute function hanairo_private.sync_player_directory();
