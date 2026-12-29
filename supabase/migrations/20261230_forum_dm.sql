-- Pesan langsung (DM) end-to-end terenkripsi untuk Forum. Server hanya menyimpan ciphertext.
create table if not exists forum_keys (
  user_id text primary key,
  public_key jsonb not null,          -- JWK ECDH P-256 (publik)
  enc_private text not null,          -- kunci privat yang dibungkus passphrase (AES-GCM, PBKDF2) - tidak bisa dibuka server
  updated_at timestamptz default now()
);
create table if not exists forum_dm_threads (
  id bigserial primary key,
  user_a text not null,               -- id lebih kecil
  user_b text not null,
  last_at timestamptz default now(),
  last_sender text,
  created_at timestamptz default now(),
  unique (user_a, user_b)
);
create table if not exists forum_dm_messages (
  id bigserial primary key,
  thread_id bigint not null references forum_dm_threads(id) on delete cascade,
  sender_id text not null,
  ciphertext text not null,
  iv text not null,
  created_at timestamptz default now(),
  read_at timestamptz
);
create index if not exists forum_dm_msg_thread on forum_dm_messages (thread_id, id desc);
create index if not exists forum_dm_thr_a on forum_dm_threads (user_a);
create index if not exists forum_dm_thr_b on forum_dm_threads (user_b);
alter table forum_keys enable row level security;
alter table forum_dm_threads enable row level security;
alter table forum_dm_messages enable row level security;
