-- Forum v3: balasan ala Discord (reply_to) dan penanda balasan AI sudah dibuat.
alter table public.forum_posts add column if not exists reply_to_id bigint references public.forum_posts(id) on delete set null;
alter table public.forum_posts add column if not exists ai_done boolean not null default false;
create index if not exists forum_posts_reply_to on public.forum_posts (reply_to_id);
