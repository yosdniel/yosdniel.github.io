-- Satu kode promo hanya boleh dipakai sekali per perangkat (per akun lisensi).
create table if not exists public.promo_redemptions (
  code text not null,
  device_id text not null,
  created_at timestamptz not null default now(),
  primary key (code, device_id)
);
alter table public.promo_redemptions enable row level security;
revoke all on public.promo_redemptions from anon, authenticated;

-- Kode promo yang dipakai pada pembayaran ini (dilepas kembali bila pembayaran kedaluwarsa).
alter table public.qris_payments add column if not exists promo_code text;
