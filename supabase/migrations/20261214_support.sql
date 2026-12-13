-- Pusat Bantuan: tiket dukungan, pesan, presence admin
create table if not exists public.support_tickets (
  id bigserial primary key,
  code text unique not null,
  user_id text not null,
  username text,
  email text,
  category text not null default 'umum',
  priority text not null default 'normal',
  subject text not null,
  status text not null default 'open', -- open | in_progress | waiting_user | resolved | closed
  device_id text,
  assigned_to text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  first_response_at timestamptz,
  closed_at timestamptz,
  rating int
);
create index if not exists support_tickets_user_idx on public.support_tickets (user_id, updated_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, updated_at desc);
create table if not exists public.support_messages (
  id bigserial primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  author_id text,
  author_name text,
  author_role text not null default 'user', -- user | admin | system
  body text not null,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);
create table if not exists public.support_presence (
  admin_id text primary key, last_seen timestamptz not null default now());
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_presence enable row level security;
