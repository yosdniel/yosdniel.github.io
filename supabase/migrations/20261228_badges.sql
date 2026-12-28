-- Verifikasi akun (centang biru, hanya diberikan developer) + sistem badge/quest
alter table public.user_accounts add column if not exists verified boolean not null default false;
alter table public.user_accounts add column if not exists verified_at timestamptz;
alter table public.user_accounts add column if not exists verified_by text;
create table if not exists public.user_badges (
  user_id text not null,
  badge_id text not null,
  source text not null default 'auto',     -- auto (quest) | manual (developer)
  granted_by text,
  note text,
  revoked boolean not null default false,  -- dicabut developer: quest tidak memberikannya lagi
  granted_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);
alter table public.user_badges enable row level security;
