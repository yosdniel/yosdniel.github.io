-- Forum MindHUB (gaya Flarum): tag, diskusi, post, suka, reaksi, ikuti, notifikasi, laporan, polling, grup, suspend
create table if not exists public.forum_tags (
  id text primary key, name text not null, description text default '', color text default '#6366f1', icon text default '💬',
  position int default 0, parent text, restricted boolean default false, created_at timestamptz default now()
);
create table if not exists public.forum_discussions (
  id bigint generated always as identity primary key,
  title text not null, slug text not null, tag_ids text[] not null default '{}',
  user_id text not null, username text not null,
  created_at timestamptz not null default now(), last_post_at timestamptz not null default now(), last_username text,
  comment_count int not null default 0, view_count int not null default 0,
  is_sticky boolean not null default false, is_locked boolean not null default false,
  is_hidden boolean not null default false, is_approved boolean not null default true,
  poll jsonb
);
create index if not exists forum_disc_last on public.forum_discussions (last_post_at desc);
create table if not exists public.forum_posts (
  id bigint generated always as identity primary key,
  discussion_id bigint not null references public.forum_discussions(id) on delete cascade,
  number int not null, user_id text not null, username text not null, content text not null,
  created_at timestamptz not null default now(), edited_at timestamptz, edited_by text,
  is_hidden boolean not null default false, hidden_by text, is_approved boolean not null default true, mentions text[] not null default '{}'
);
create index if not exists forum_posts_disc on public.forum_posts (discussion_id, number);
create table if not exists public.forum_likes (post_id bigint not null references public.forum_posts(id) on delete cascade, user_id text not null, primary key (post_id, user_id));
create table if not exists public.forum_reactions (post_id bigint not null references public.forum_posts(id) on delete cascade, user_id text not null, emoji text not null, primary key (post_id, user_id));
create table if not exists public.forum_follows (user_id text not null, discussion_id bigint not null references public.forum_discussions(id) on delete cascade, state text not null default 'follow', last_read int not null default 0, primary key (user_id, discussion_id));
create table if not exists public.forum_notifications (
  id bigint generated always as identity primary key, user_id text not null, type text not null, from_user text, discussion_id bigint, post_id bigint, post_number int, title text,
  is_read boolean not null default false, created_at timestamptz not null default now()
);
create index if not exists forum_notif_user on public.forum_notifications (user_id, created_at desc);
create table if not exists public.forum_flags (id bigint generated always as identity primary key, post_id bigint not null references public.forum_posts(id) on delete cascade, reporter text not null, reason text not null, detail text, status text not null default 'open', resolved_by text, created_at timestamptz not null default now());
create table if not exists public.forum_poll_votes (discussion_id bigint not null references public.forum_discussions(id) on delete cascade, user_id text not null, option_id text not null, primary key (discussion_id, user_id, option_id));
create table if not exists public.forum_groups (id text primary key, name text not null, color text default '#6366f1', icon text default '👥', perms text[] not null default '{}', built_in boolean default false);
create table if not exists public.forum_user_groups (user_id text not null, group_id text not null references public.forum_groups(id) on delete cascade, primary key (user_id, group_id));
create table if not exists public.forum_user_state (user_id text primary key, bio text default '', suspended_until timestamptz, suspend_reason text, suspended_by text, updated_at timestamptz default now());
alter table public.forum_tags enable row level security; alter table public.forum_discussions enable row level security; alter table public.forum_posts enable row level security;
alter table public.forum_likes enable row level security; alter table public.forum_reactions enable row level security; alter table public.forum_follows enable row level security;
alter table public.forum_notifications enable row level security; alter table public.forum_flags enable row level security; alter table public.forum_poll_votes enable row level security;
alter table public.forum_groups enable row level security; alter table public.forum_user_groups enable row level security; alter table public.forum_user_state enable row level security;
insert into public.forum_tags (id,name,description,color,icon,position) values
 ('umum','Umum','Obrolan bebas seputar MindHUB dan komunitas.','#6366f1','💬',1),
 ('bantuan','Bantuan','Tanya jawab penggunaan portal dan userscript.','#10b981','🛟',2),
 ('pengumuman','Pengumuman','Kabar resmi dan pembaruan dari tim.','#f59e0b','📣',3),
 ('saran','Saran & Fitur','Usulan fitur dan perbaikan.','#ec4899','💡',4)
 on conflict (id) do nothing;
insert into public.forum_groups (id,name,color,icon,perms,built_in) values
 ('member','Anggota','#64748b','👤','{discussion.start,discussion.reply,post.like,post.react,post.edit_own,post.flag,poll.vote}',true),
 ('moderator','Moderator','#6366f1','🛡️','{discussion.start,discussion.reply,post.like,post.react,post.edit_own,post.flag,poll.vote,discussion.moderate,post.approve,flag.view,user.suspend}',true)
 on conflict (id) do nothing;
