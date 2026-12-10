-- MindHUB API v3: rate-limit, OTP server-side, sesi/refresh token, log aktivitas, label perangkat.
-- Semua tabel hanya boleh diakses API server (service role): RLS aktif tanpa policy.

create table if not exists public.auth_attempts (
  id         bigserial primary key,
  key        text not null,
  kind       text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_lookup on public.auth_attempts (kind, key, created_at desc);

create table if not exists public.auth_otps (
  id          uuid primary key default gen_random_uuid(),
  purpose     text not null,
  email       text not null,
  user_id     text,
  code_hash   text not null,
  attempts    int  not null default 0,
  expires_at  timestamptz not null,
  consumed_at timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists auth_otps_lookup on public.auth_otps (purpose, email, created_at desc);

create table if not exists public.auth_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      text not null,
  refresh_hash text not null,
  device_id    text,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  revoked_at   timestamptz
);
create index if not exists auth_sessions_user on public.auth_sessions (user_id, created_at desc);
create index if not exists auth_sessions_refresh on public.auth_sessions (refresh_hash);

create table if not exists public.auth_activity (
  id         bigserial primary key,
  user_id    text not null,
  event      text not null,
  ip         text,
  user_agent text,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists auth_activity_user on public.auth_activity (user_id, created_at desc);

create table if not exists public.user_devices (
  user_id    text not null,
  device_id  text not null,
  label      text,
  last_seen  timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

alter table public.auth_attempts enable row level security;
alter table public.auth_otps     enable row level security;
alter table public.auth_sessions enable row level security;
alter table public.auth_activity enable row level security;
alter table public.user_devices  enable row level security;
revoke all on public.auth_attempts, public.auth_otps, public.auth_sessions,
              public.auth_activity, public.user_devices from anon, authenticated;

-- Pembersihan data lama (opsional, jalankan berkala / pg_cron):
-- delete from public.auth_attempts where created_at < now() - interval '2 days';
-- delete from public.auth_otps     where created_at < now() - interval '1 day';
-- delete from public.auth_sessions where expires_at < now() - interval '30 days';
