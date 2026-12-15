-- Integritas userscript, kebijakan versi minimum, dan hold perangkat
create table if not exists public.client_versions (
  device_id text primary key,
  version text,
  hash text,
  hash_ok boolean,
  mismatch_count int not null default 0,
  hold boolean not null default false,
  hold_reason text,
  hold_at timestamptz,
  exempt boolean not null default false,
  legacy boolean not null default false,
  ua text,
  ip text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists client_versions_seen_idx on public.client_versions (last_seen desc);
create table if not exists public.release_hashes (
  hash text primary key,
  version text not null,
  status text not null default 'official',   -- official | beta | revoked
  note text,
  created_at timestamptz not null default now()
);
create index if not exists release_hashes_ver_idx on public.release_hashes (version);
alter table public.client_versions enable row level security;
alter table public.release_hashes enable row level security;
