-- Forum v2: blokir, pin post, mute, profil, AI Assistant (@mindai)
create table if not exists public.forum_blocks (
  blocker_id text not null, blocked_id text not null, created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index if not exists forum_blocks_blocked on public.forum_blocks (blocked_id);
alter table public.forum_blocks enable row level security;
alter table public.forum_posts add column if not exists is_pinned boolean not null default false;
alter table public.forum_posts add column if not exists pinned_by text;
alter table public.forum_posts add column if not exists is_ai boolean not null default false;
alter table public.forum_user_state add column if not exists muted_until timestamptz;
alter table public.forum_user_state add column if not exists mute_scope text;      -- all | replies | topics
alter table public.forum_user_state add column if not exists mute_reason text;
alter table public.forum_user_state add column if not exists muted_by text;
alter table public.forum_user_state add column if not exists website text default '';
alter table public.forum_user_state add column if not exists location text default '';
alter table public.forum_user_state add column if not exists cover text default '';
alter table public.forum_user_state add column if not exists pins jsonb not null default '[]'::jsonb;  -- id diskusi yang dipin di profil
