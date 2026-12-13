-- Mindspace AI: memori, umpan balik
create table if not exists public.ai_memory (
  user_id text primary key, items jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.ai_feedback (
  id bigserial primary key, user_id text not null, rating int not null, scope text, question text, answer text, note text,
  created_at timestamptz not null default now());
create index if not exists ai_feedback_created_idx on public.ai_feedback (created_at desc);
alter table public.ai_memory enable row level security;
alter table public.ai_feedback enable row level security;
