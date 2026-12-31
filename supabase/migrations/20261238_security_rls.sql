-- Audit keamanan: tabel-tabel ini belum punya RLS sehingga bisa dibaca kunci anon yang ada di klien.
-- Semua akses aplikasi lewat server (service role) yang melewati RLS, jadi tidak ada perubahan fungsi.
alter table if exists public.auth_otps enable row level security;
alter table if exists public.user_devices enable row level security;
alter table if exists public.forum_attachments enable row level security;
alter table if exists public.forum_drafts enable row level security;
alter table if exists public.forum_user_follows enable row level security;
