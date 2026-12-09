-- Backup data KPM dari userscript (satu baris per device_id).
create table if not exists public.backups (
  device_id   text primary key,
  backup_data jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Hanya API server (service role) yang boleh membaca/menulis.
-- RLS aktif tanpa policy = anon & authenticated tidak bisa mengakses sama sekali.
alter table public.backups enable row level security;
revoke all on public.backups from anon, authenticated;
