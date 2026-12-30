-- Forum batch 3: draf server (3), lampiran gambar (4), gabung diskusi (8).
create table if not exists public.forum_drafts (
  user_id text not null,
  key text not null,
  data text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create table if not exists public.forum_attachments (
  id bigserial primary key,
  user_id text not null,
  mime text not null,
  data text not null,
  created_at timestamptz not null default now()
);
alter table public.forum_discussions add column if not exists merged_into bigint;
