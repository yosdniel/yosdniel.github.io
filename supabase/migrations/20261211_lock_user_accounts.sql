-- Kunci tabel sensitif dari akses langsung browser (key anon).
-- PRASYARAT: SUPABASE_SERVICE_ROLE_KEY sudah terpasang di Vercel dan API terbaru sudah ter-deploy.
-- Service role melewati RLS, jadi API server tetap berfungsi.

alter table public.user_accounts enable row level security;

-- Hapus semua policy lama pada user_accounts (anon/authenticated tidak boleh baca/tulis).
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='user_accounts' loop
    execute format('drop policy %I on public.user_accounts', p.policyname);
  end loop;
end $$;

revoke all on public.user_accounts from anon, authenticated;

-- releases: baca tetap publik (halaman unduh), tulis hanya lewat API (developer).
alter table public.releases enable row level security;
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='releases' loop
    execute format('drop policy %I on public.releases', p.policyname);
  end loop;
end $$;
create policy releases_public_read on public.releases for select using (true);
revoke insert, update, delete on public.releases from anon, authenticated;

-- Pemeriksaan: hasil query ini harus 0 baris policy untuk user_accounts.
-- select * from pg_policies where tablename = 'user_accounts';
