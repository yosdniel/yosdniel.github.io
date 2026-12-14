-- Operasional: pengaturan, balasan cepat, promo, log galat klien, penggabungan tiket
create table if not exists public.app_settings (
  key text primary key, value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(), updated_by text);
create table if not exists public.canned_replies (
  id bigserial primary key, title text not null, body text not null, created_by text, created_at timestamptz not null default now());
create table if not exists public.promo_codes (
  code text primary key, kind text not null default 'percent', value int not null default 10,
  max_uses int not null default 0, used_count int not null default 0,
  expires_at timestamptz, active boolean not null default true, note text, created_by text,
  created_at timestamptz not null default now());
create table if not exists public.client_errors (
  id bigserial primary key, version text, kind text, message text, page text, device_id text,
  created_at timestamptz not null default now());
create index if not exists client_errors_idx on public.client_errors (created_at desc);
alter table public.support_tickets add column if not exists merged_into bigint;
alter table public.app_settings enable row level security;
alter table public.canned_replies enable row level security;
alter table public.promo_codes enable row level security;
alter table public.client_errors enable row level security;

-- Foto profil
alter table if exists public.user_accounts add column if not exists avatar_url text;
