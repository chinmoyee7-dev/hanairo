alter table public.pailo_profiles rename to hanairo_profiles;
alter table public.pailo_friends rename to hanairo_friends;
alter table public.pailo_messages rename to hanairo_messages;
alter table public.hanairo_profiles alter column display_name set default 'Hanairo player';

alter table public.hanairo_profiles rename constraint pailo_profiles_pkey to hanairo_profiles_pkey;
alter table public.hanairo_profiles rename constraint pailo_profiles_id_fkey to hanairo_profiles_id_fkey;
alter table public.hanairo_profiles rename constraint pailo_profiles_display_name_check to hanairo_profiles_display_name_check;
alter table public.hanairo_profiles rename constraint pailo_profiles_flower_count_check to hanairo_profiles_flower_count_check;
alter table public.hanairo_profiles rename constraint pailo_profiles_star_count_check to hanairo_profiles_star_count_check;
alter table public.hanairo_friends rename constraint pailo_friends_pkey to hanairo_friends_pkey;
alter table public.hanairo_friends rename constraint pailo_friends_sender_id_fkey to hanairo_friends_sender_id_fkey;
alter table public.hanairo_friends rename constraint pailo_friends_recipient_id_fkey to hanairo_friends_recipient_id_fkey;
alter table public.hanairo_friends rename constraint pailo_friends_check to hanairo_friends_check;
alter table public.hanairo_messages rename constraint pailo_messages_pkey to hanairo_messages_pkey;
alter table public.hanairo_messages rename constraint pailo_messages_friendship_id_fkey to hanairo_messages_friendship_id_fkey;
alter table public.hanairo_messages rename constraint pailo_messages_sender_id_fkey to hanairo_messages_sender_id_fkey;
alter table public.hanairo_messages rename constraint pailo_messages_body_check to hanairo_messages_body_check;

alter index public.pailo_friends_unique_pair rename to hanairo_friends_unique_pair;
alter index public.pailo_friends_sender rename to hanairo_friends_sender;
alter index public.pailo_friends_recipient rename to hanairo_friends_recipient;
alter index public.pailo_messages_thread rename to hanairo_messages_thread;
alter index public.pailo_messages_sender rename to hanairo_messages_sender;
alter sequence public.pailo_friends_id_seq rename to hanairo_friends_id_seq;
alter sequence public.pailo_messages_id_seq rename to hanairo_messages_id_seq;
alter function public.pailo_preserve_reward_counts() rename to hanairo_preserve_reward_counts;
alter trigger pailo_keep_reward_counts on public.hanairo_profiles rename to hanairo_keep_reward_counts;

alter policy pailo_profiles_read on public.hanairo_profiles rename to hanairo_profiles_read;
alter policy pailo_profiles_create on public.hanairo_profiles rename to hanairo_profiles_create;
alter policy pailo_profiles_edit on public.hanairo_profiles rename to hanairo_profiles_edit;
alter policy pailo_friends_read on public.hanairo_friends rename to hanairo_friends_read;
alter policy pailo_friends_request on public.hanairo_friends rename to hanairo_friends_request;
alter policy pailo_friends_accept on public.hanairo_friends rename to hanairo_friends_accept;
alter policy pailo_friends_cancel on public.hanairo_friends rename to hanairo_friends_cancel;
alter policy pailo_messages_read on public.hanairo_messages rename to hanairo_messages_read;
alter policy pailo_messages_send on public.hanairo_messages rename to hanairo_messages_send;

create table public.hanairo_rewards (
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_date date not null,
  reward_type text not null check (reward_type in ('flower', 'star')),
  earned_at timestamptz not null default now(),
  primary key (user_id, reward_date, reward_type)
);

alter table public.hanairo_rewards enable row level security;
revoke all on public.hanairo_rewards from public, anon, authenticated;
grant select, insert on public.hanairo_rewards to authenticated;
create policy hanairo_rewards_read on public.hanairo_rewards for select to authenticated
  using (user_id = (select auth.uid()));
create policy hanairo_rewards_save on public.hanairo_rewards for insert to authenticated
  with check (user_id = (select auth.uid()));
