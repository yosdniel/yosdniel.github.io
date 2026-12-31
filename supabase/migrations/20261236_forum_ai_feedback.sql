-- Penilaian jawaban MindAI (👍/👎). Dijalankan setelah 20261235_forum_batch3.sql.
create table if not exists public.forum_ai_feedback (
  post_id bigint not null references public.forum_posts(id) on delete cascade,
  user_id text not null,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists forum_ai_feedback_post on public.forum_ai_feedback (post_id);

alter table public.forum_ai_feedback enable row level security;
