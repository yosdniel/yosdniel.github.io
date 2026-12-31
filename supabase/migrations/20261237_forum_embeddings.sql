-- Pencarian semantik forum (pgvector). Dijalankan setelah 20261236_forum_ai_feedback.sql.
create extension if not exists vector;
alter table public.forum_posts add column if not exists embedding vector(768);
create index if not exists forum_posts_embedding_idx on public.forum_posts using hnsw (embedding vector_cosine_ops);

create or replace function public.match_forum_posts(query_embedding vector(768), match_count int, min_score float)
returns table (id bigint, discussion_id bigint, number int, content text, username text, created_at timestamptz, score float)
language sql stable
as $$
  select p.id, p.discussion_id, p.number, p.content, p.username, p.created_at, 1 - (p.embedding <=> query_embedding) as score
  from public.forum_posts p
  where p.embedding is not null and p.is_approved and not p.is_hidden
    and 1 - (p.embedding <=> query_embedding) >= min_score
  order by p.embedding <=> query_embedding
  limit match_count
$$;

-- Hanya server (service role) yang boleh memanggil fungsi ini.
revoke execute on function public.match_forum_posts(vector, int, float) from public, anon, authenticated;
