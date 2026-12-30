-- Forum batch 1: warna aksen profil (36), preferensi notifikasi (37), ikuti profil (15).
alter table public.forum_user_state add column if not exists accent text not null default '';
alter table public.forum_user_state add column if not exists notif_prefs jsonb not null default '{}'::jsonb;
create table if not exists public.forum_user_follows (
  follower_id text not null,
  followed_id text not null,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id)
);
create index if not exists forum_user_follows_followed on public.forum_user_follows (followed_id);
