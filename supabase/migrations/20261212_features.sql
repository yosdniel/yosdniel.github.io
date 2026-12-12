-- Fitur: log audit, riwayat porsi, trial, QRIS statis dinamis. Semua tabel RLS aktif tanpa policy (hanya service role).
create table if not exists public.audit_log (
  id bigserial primary key, created_at timestamptz not null default now(),
  actor text not null, actor_role text, action text not null, target text, detail jsonb default '{}'::jsonb, ip text);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

create table if not exists public.portion_history (
  id bigserial primary key, device_id text not null, day date not null,
  besar int not null default 0, kecil int not null default 0, total_kpm int not null default 0, libur int not null default 0,
  updated_at timestamptz not null default now(), unique (device_id, day));

create table if not exists public.trials (
  id bigserial primary key, device_id text not null unique, user_id text not null unique,
  started_at timestamptz not null default now(), exp_date date);

create table if not exists public.qris_payments (
  id bigserial primary key, ref text not null unique, device_id text not null, paket_hari int not null,
  base_amount int not null, amount int not null, payload text not null,
  status text not null default 'pending', created_at timestamptz not null default now(), expires_at timestamptz not null,
  confirmed_by text, confirmed_at timestamptz);
create index if not exists qris_pending_idx on public.qris_payments (status, amount);

alter table public.audit_log enable row level security;
alter table public.portion_history enable row level security;
alter table public.trials enable row level security;
alter table public.qris_payments enable row level security;

-- Versi backup, referral
create table if not exists public.backup_versions (
  id bigserial primary key, device_id text not null, created_at timestamptz not null default now(),
  backup_data jsonb not null, size_bytes int not null default 0, kpm_count int not null default 0,
  hash text, label text, created_by text);
create index if not exists backup_versions_dev_idx on public.backup_versions (device_id, created_at desc);

create table if not exists public.referrals (
  user_id text primary key, code text not null unique, created_at timestamptz not null default now());

create table if not exists public.referral_uses (
  id bigserial primary key, code text not null, referrer_id text not null, referee_id text not null unique,
  referrer_claimed boolean not null default false, referee_claimed boolean not null default false,
  created_at timestamptz not null default now());
create index if not exists referral_uses_referrer_idx on public.referral_uses (referrer_id);

alter table public.backup_versions enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_uses enable row level security;
