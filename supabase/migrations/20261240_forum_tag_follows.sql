-- Ikuti tag forum: umpan diskusi dari tag yang diikuti (di dalam aplikasi).
create table if not exists public.forum_tag_follows (
  user_id text not null,
  tag_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, tag_id)
);
alter table public.forum_tag_follows enable row level security;
revoke all on public.forum_tag_follows from anon, authenticated;
