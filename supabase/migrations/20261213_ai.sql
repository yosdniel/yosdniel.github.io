-- Mindspace AI: memori, umpan balik
create table if not exists public.ai_memory (
  user_id text primary key, items jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.ai_feedback (
  id bigserial primary key, user_id text not null, rating int not null, scope text, question text, answer text, note text,
  created_at timestamptz not null default now());
create index if not exists ai_feedback_created_idx on public.ai_feedback (created_at desc);
alter table public.ai_memory enable row level security;
alter table public.ai_feedback enable row level security;

-- Kuota AI permanen & laporan Autopilot terjadwal
create table if not exists public.ai_usage (
  user_id text not null, day date not null, n int not null default 0, primary key (user_id, day));
create table if not exists public.autopilot_reports (
  id bigserial primary key, created_at timestamptz not null default now(), summary text, findings jsonb not null default '[]'::jsonb, counts jsonb not null default '{}'::jsonb);
create index if not exists autopilot_reports_created_idx on public.autopilot_reports (created_at desc);
alter table public.ai_usage enable row level security;
alter table public.autopilot_reports enable row level security;
