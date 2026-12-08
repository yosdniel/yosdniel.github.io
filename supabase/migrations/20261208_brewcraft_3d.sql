-- BrewCraft 3D: migrasi idempoten dari skema legacy (stagecraft_3d) ke brewcraft_3d.
-- Aman dijalankan berulang. Kolom user_id dan relasi ke user_accounts tidak diubah.

-- 1) Skema: rename bila legacy ada dan skema baru belum ada
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'stagecraft_3d')
     AND NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'brewcraft_3d') THEN
    ALTER SCHEMA stagecraft_3d RENAME TO brewcraft_3d;
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS brewcraft_3d;

-- 2) Rename tabel/view legacy (hanya bila ada dan target belum ada)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('promoter_agencies','brewcraft_saves'),
    ('concert_history','brewcraft_daily_logs'),
    ('cash_transactions','brewcraft_cash_ledger')
  ) AS t(old_name,new_name) LOOP
    IF to_regclass('brewcraft_3d.'||r.old_name) IS NOT NULL AND to_regclass('brewcraft_3d.'||r.new_name) IS NULL THEN
      EXECUTE format('ALTER TABLE brewcraft_3d.%I RENAME TO %I', r.old_name, r.new_name);
    END IF;
  END LOOP;
  IF to_regclass('brewcraft_3d.v_global_leaderboard') IS NOT NULL THEN
    DROP VIEW IF EXISTS brewcraft_3d.v_global_leaderboard;
  END IF;
END $$;

-- 3) Rename kolom legacy (guard per kolom)
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('brewcraft_saves','agency_name','shop_name'),
    ('brewcraft_saves','balance','cash'),
    ('brewcraft_saves','reputation_score','reputation'),
    ('brewcraft_daily_logs','concert_rating','rating'),
    ('brewcraft_daily_logs','ticket_revenue','revenue')
  ) AS t(tbl,old_col,new_col) LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='brewcraft_3d' AND table_name=r.tbl AND column_name=r.old_col)
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='brewcraft_3d' AND table_name=r.tbl AND column_name=r.new_col) THEN
      EXECUTE format('ALTER TABLE brewcraft_3d.%I RENAME COLUMN %I TO %I', r.tbl, r.old_col, r.new_col);
    END IF;
  END LOOP;
END $$;

-- 4) Tabel inti
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_saves (
  id bigserial PRIMARY KEY,
  shop_slug text NOT NULL,
  slot int NOT NULL DEFAULT 1,
  shop_name text NOT NULL DEFAULT 'Kedai Kopi',
  game_day int NOT NULL DEFAULT 1,
  cash numeric NOT NULL DEFAULT 0,
  total_net_worth numeric NOT NULL DEFAULT 0,
  reputation numeric NOT NULL DEFAULT 1,
  shop_tier int NOT NULL DEFAULT 1,
  interior_theme text NOT NULL DEFAULT 'japandi',
  difficulty text NOT NULL DEFAULT 'standard',
  scenario text NOT NULL DEFAULT 'sandbox',
  layout jsonb NOT NULL DEFAULT '[]'::jsonb,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Lengkapi kolom bila tabel hasil rename lebih lama
ALTER TABLE brewcraft_3d.brewcraft_saves
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS slot int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS shop_name text, ADD COLUMN IF NOT EXISTS game_day int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS cash numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS total_net_worth numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reputation numeric NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS shop_tier int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS interior_theme text NOT NULL DEFAULT 'japandi', ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS scenario text NOT NULL DEFAULT 'sandbox', ADD COLUMN IF NOT EXISTS layout jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS state jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
-- Backfill slug untuk baris lama
UPDATE brewcraft_3d.brewcraft_saves SET shop_slug = 'legacy-' || id::text WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_saves SET shop_name = 'Kedai Kopi' WHERE shop_name IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_saves_slug_uq ON brewcraft_3d.brewcraft_saves (shop_slug);
CREATE INDEX IF NOT EXISTS brewcraft_saves_user_idx ON brewcraft_3d.brewcraft_saves (user_id);

CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_layouts (
  id bigserial PRIMARY KEY,
  shop_slug text NOT NULL,
  preset_name text NOT NULL,
  theme text NOT NULL DEFAULT 'japandi',
  layout jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_id bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_slug, preset_name)
);
CREATE INDEX IF NOT EXISTS brewcraft_layouts_user_idx ON brewcraft_3d.brewcraft_layouts (user_id);

CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_recipes (
  id bigserial PRIMARY KEY,
  shop_slug text NOT NULL,
  recipe_key text NOT NULL,
  name text NOT NULL,
  recipe jsonb NOT NULL DEFAULT '{}'::jsonb,
  price numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  user_id bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_slug, recipe_key)
);
CREATE INDEX IF NOT EXISTS brewcraft_recipes_user_idx ON brewcraft_3d.brewcraft_recipes (user_id);

CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_daily_logs (
  id bigserial PRIMARY KEY,
  shop_slug text,
  game_day int,
  revenue numeric NOT NULL DEFAULT 0,
  expenses numeric NOT NULL DEFAULT 0,
  net_profit numeric NOT NULL DEFAULT 0,
  customers int NOT NULL DEFAULT 0,
  rating numeric NOT NULL DEFAULT 0,
  log jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE brewcraft_3d.brewcraft_daily_logs
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS game_day int,
  ADD COLUMN IF NOT EXISTS revenue numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS expenses numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_profit numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS customers int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS log jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS user_id bigint, ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
UPDATE brewcraft_3d.brewcraft_daily_logs SET shop_slug = 'legacy' WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_daily_logs d SET game_day = r.rn FROM (SELECT ctid AS c, row_number() OVER (ORDER BY created_at, ctid) AS rn FROM brewcraft_3d.brewcraft_daily_logs) r WHERE d.ctid = r.c AND d.game_day IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_daily_logs_uq ON brewcraft_3d.brewcraft_daily_logs (shop_slug, game_day);
CREATE INDEX IF NOT EXISTS brewcraft_daily_logs_user_idx ON brewcraft_3d.brewcraft_daily_logs (user_id);

CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_leaderboard (
  id bigserial PRIMARY KEY,
  shop_slug text NOT NULL UNIQUE,
  shop_name text NOT NULL,
  net_worth numeric NOT NULL DEFAULT 0,
  reputation numeric NOT NULL DEFAULT 1,
  game_day int NOT NULL DEFAULT 1,
  scenario text NOT NULL DEFAULT 'sandbox',
  user_id bigint,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS brewcraft_leaderboard_nw_idx ON brewcraft_3d.brewcraft_leaderboard (net_worth DESC);

-- 5) Backfill user_id (contoh aman): isi dari public.user_accounts hanya bila ada kolom pencocok.
-- Lakukan manual setelah memastikan pemetaan benar, contoh:
--   UPDATE brewcraft_3d.brewcraft_saves s SET user_id = u.id
--   FROM public.user_accounts u WHERE s.user_id IS NULL AND u.username = s.legacy_owner_username;
-- Foreign key opsional (tidak dipasang paksa agar data lama tidak gagal):
DO $$
BEGIN
  IF to_regclass('public.user_accounts') IS NOT NULL THEN
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'brewcraft_saves_user_fk') THEN
        ALTER TABLE brewcraft_3d.brewcraft_saves ADD CONSTRAINT brewcraft_saves_user_fk
          FOREIGN KEY (user_id) REFERENCES public.user_accounts(id) ON DELETE SET NULL NOT VALID;
      END IF;
    EXCEPTION WHEN others THEN RAISE NOTICE 'FK user_accounts dilewati: %', SQLERRM;
    END;
  END IF;
END $$;

-- 6) RLS. Situs memakai sesi cookie kustom (bukan Supabase Auth), sehingga auth.uid() tidak
-- mengenali pemain. Kebijakan berikut mengizinkan anon hanya operasi dengan batasan data;
-- penegakan kepemilikan ketat sebaiknya lewat endpoint server memakai service role.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['brewcraft_saves','brewcraft_layouts','brewcraft_recipes','brewcraft_daily_logs','brewcraft_leaderboard'] LOOP
    EXECUTE format('ALTER TABLE brewcraft_3d.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_read', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_update', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR SELECT TO anon, authenticated USING (true)', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR INSERT TO anon, authenticated WITH CHECK (length(shop_slug) BETWEEN 3 AND 40)', t||'_insert', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR UPDATE TO anon, authenticated USING (length(shop_slug) BETWEEN 3 AND 40) WITH CHECK (length(shop_slug) BETWEEN 3 AND 40)', t||'_update', t);
  END LOOP;
  -- Tidak ada kebijakan DELETE: penghapusan hanya lewat service role.
END $$;

GRANT USAGE ON SCHEMA brewcraft_3d TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA brewcraft_3d TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA brewcraft_3d TO anon, authenticated;
-- Setelah menjalankan: Supabase Dashboard > Settings > API > Exposed schemas, tambahkan brewcraft_3d.
