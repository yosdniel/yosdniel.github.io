-- Forum batch 2: jawaban terbaik (14), status profil (19).
alter table public.forum_posts add column if not exists is_best boolean not null default false;
alter table public.forum_user_state add column if not exists status text not null default '';
create index if not exists forum_posts_best on public.forum_posts (discussion_id) where is_best;
