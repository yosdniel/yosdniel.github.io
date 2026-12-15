-- Shortlink: minduniverse.id/s/<kode> (dibuat hanya oleh developer)
create table if not exists public.short_links (
  code text primary key,                  -- selalu huruf kecil
  target_url text not null,
  title text,
  owner_id text,
  active boolean not null default true,
  clicks bigint not null default 0,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.link_clicks (
  id bigserial primary key,
  code text not null,
  at timestamptz not null default now(),
  referer text,
  country text,
  device text,
  browser text,
  os text,
  is_bot boolean not null default false,
  ip_hash text
);
create index if not exists link_clicks_code_at_idx on public.link_clicks (code, at desc);
alter table public.short_links enable row level security;
alter table public.link_clicks enable row level security;
