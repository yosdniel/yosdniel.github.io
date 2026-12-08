-- BrewCraft 3D: rename SELURUH tabel dan kolom legacy (stagecraft/concert) secara idempoten.
-- LANGKAH 1: jalankan blok "DISCOVERY" di paling bawah (di-comment) untuk melihat nama asli di database Anda.
-- LANGKAH 2: sesuaikan daftar mapping v_tables / v_columns bila ada nama yang berbeda, lalu jalankan seluruh file.
-- Aman diulang: setiap rename dijaga IF EXISTS dan target belum ada. Kolom user_id dan tabel user_accounts TIDAK disentuh.

BEGIN;

-- 0) Skema
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name='stagecraft_3d')
     AND NOT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name='brewcraft_3d') THEN
    ALTER SCHEMA stagecraft_3d RENAME TO brewcraft_3d;
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS brewcraft_3d;

-- 1) Rename tabel / view / sequence (schema brewcraft_3d dan public)
DO $$
DECLARE
  v_tables text[][] := ARRAY[
    -- ['nama_lama','nama_baru']
    ['promoter_agencies','brewcraft_saves'],
    ['agencies','brewcraft_saves'],
    ['concert_history','brewcraft_daily_logs'],
    ['concert_logs','brewcraft_daily_logs'],
    ['cash_transactions','brewcraft_cash_ledger'],
    ['artists','brewcraft_staff'],
    ['artist_roster','brewcraft_staff'],
    ['venues','brewcraft_layouts'],
    ['venue_layouts','brewcraft_layouts'],
    ['stage_layouts','brewcraft_layouts'],
    ['setlists','brewcraft_recipes'],
    ['master_equipment','brewcraft_equipment'],
    ['equipment','brewcraft_equipment'],
    ['crew','brewcraft_staff'],
    ['crew_members','brewcraft_staff'],
    ['tours','brewcraft_scenarios'],
    ['global_leaderboard','brewcraft_leaderboard'],
    ['leaderboard','brewcraft_leaderboard']
  ];
  s text; i int; rel regclass; kind "char";
BEGIN
  FOREACH s IN ARRAY ARRAY['brewcraft_3d','public'] LOOP
    FOR i IN 1..array_length(v_tables,1) LOOP
      rel := to_regclass(format('%I.%I', s, v_tables[i][1]));
      -- di schema public hanya sentuh tabel yang memang bernama legacy khas game (bukan tabel situs)
      IF s = 'public' AND v_tables[i][1] IN ('equipment','agencies','artists','venues','crew','tours','leaderboard','setlists') THEN CONTINUE; END IF;
      IF rel IS NOT NULL AND to_regclass(format('brewcraft_3d.%I', v_tables[i][2])) IS NULL THEN
        SELECT relkind INTO kind FROM pg_class WHERE oid = rel;
        IF kind IN ('r','p') THEN
          EXECUTE format('ALTER TABLE %s RENAME TO %I', rel, v_tables[i][2]);
          IF s <> 'brewcraft_3d' THEN EXECUTE format('ALTER TABLE %I.%I SET SCHEMA brewcraft_3d', s, v_tables[i][2]); END IF;
        ELSIF kind = 'v' THEN
          EXECUTE format('DROP VIEW IF EXISTS %s CASCADE', rel);  -- view dibuat ulang di bagian 5
        END IF;
      END IF;
    END LOOP;
  END LOOP;
  DROP VIEW IF EXISTS brewcraft_3d.v_global_leaderboard CASCADE;
END $$;

-- 2) Rename kolom di semua tabel brewcraft_3d
DO $$
DECLARE
  v_cols text[][] := ARRAY[
    -- ['kolom_lama','kolom_baru'] diterapkan ke tabel mana pun yang punya kolom lama
    ['agency_name','shop_name'],
    ['promoter_name','shop_name'],
    ['balance','cash'],
    ['money','cash'],
    ['fame','reputation'],
    ['reputation_score','reputation'],
    ['agency_level','shop_tier'],
    ['agency_tier','shop_tier'],
    ['venue_theme','interior_theme'],
    ['venue_layout','layout'],
    ['stage_layout','layout'],
    ['concert_rating','rating'],
    ['concert_day','game_day'],
    ['ticket_revenue','revenue'],
    ['ticket_price','price'],
    ['attendance','customers'],
    ['crowd_size','customers'],
    ['total_expenses','expenses'],
    ['profit','net_profit'],
    ['setlist','recipe'],
    ['master_equipment','equipment'],
    ['equipment_tier','tier'],
    ['artist_name','name'],
    ['crew_role','role'],
    ['game_state','state'],
    ['net_worth','total_net_worth']
  ];
  t record; i int;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
           WHERE n.nspname='brewcraft_3d' AND c.relkind IN ('r','p') LOOP
    FOR i IN 1..array_length(v_cols,1) LOOP
      -- jangan menabrak kolom leaderboard.net_worth yang memang dipakai game
      IF t.relname='brewcraft_leaderboard' AND v_cols[i][1]='net_worth' THEN CONTINUE; END IF;
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='brewcraft_3d' AND table_name=t.relname AND column_name=v_cols[i][1])
         AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='brewcraft_3d' AND table_name=t.relname AND column_name=v_cols[i][2]) THEN
        EXECUTE format('ALTER TABLE brewcraft_3d.%I RENAME COLUMN %I TO %I', t.relname, v_cols[i][1], v_cols[i][2]);
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- 3) Tabel target (dibuat bila belum ada) + kolom yang dibutuhkan game
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_saves (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_layouts (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_recipes (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_daily_logs (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_leaderboard (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_staff (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_equipment (id bigserial PRIMARY KEY);
CREATE TABLE IF NOT EXISTS brewcraft_3d.brewcraft_cash_ledger (id bigserial PRIMARY KEY);

ALTER TABLE brewcraft_3d.brewcraft_saves
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS slot int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS shop_name text NOT NULL DEFAULT 'Kedai Kopi', ADD COLUMN IF NOT EXISTS game_day int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS cash numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS total_net_worth numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reputation numeric NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS shop_tier int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS interior_theme text NOT NULL DEFAULT 'japandi', ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS scenario text NOT NULL DEFAULT 'sandbox', ADD COLUMN IF NOT EXISTS layout jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS state jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_layouts
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS preset_name text, ADD COLUMN IF NOT EXISTS theme text DEFAULT 'japandi',
  ADD COLUMN IF NOT EXISTS layout jsonb NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_recipes
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS recipe_key text, ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS recipe jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS price numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_daily_logs
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS game_day int, ADD COLUMN IF NOT EXISTS revenue numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expenses numeric NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS net_profit numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customers int NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS rating numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS log jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_leaderboard
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS shop_name text, ADD COLUMN IF NOT EXISTS net_worth numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reputation numeric NOT NULL DEFAULT 1, ADD COLUMN IF NOT EXISTS game_day int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS scenario text DEFAULT 'sandbox', ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_staff
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS name text, ADD COLUMN IF NOT EXISTS role text,
  ADD COLUMN IF NOT EXISTS stats jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_equipment
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS equipment_key text, ADD COLUMN IF NOT EXISTS tier int NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS condition numeric NOT NULL DEFAULT 100, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE brewcraft_3d.brewcraft_cash_ledger
  ADD COLUMN IF NOT EXISTS shop_slug text, ADD COLUMN IF NOT EXISTS kind text, ADD COLUMN IF NOT EXISTS amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS note text, ADD COLUMN IF NOT EXISTS user_id bigint,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- 4) Backfill aman
UPDATE brewcraft_3d.brewcraft_saves SET shop_slug='legacy-'||id::text WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_daily_logs SET shop_slug='legacy' WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_daily_logs d SET game_day = r.rn FROM (SELECT ctid AS c, row_number() OVER (ORDER BY created_at, ctid) AS rn FROM brewcraft_3d.brewcraft_daily_logs) r WHERE d.ctid = r.c AND d.game_day IS NULL;
UPDATE brewcraft_3d.brewcraft_leaderboard SET shop_slug='legacy-'||id::text WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_leaderboard SET shop_name='Kedai Kopi' WHERE shop_name IS NULL;
UPDATE brewcraft_3d.brewcraft_layouts SET shop_slug='legacy-'||id::text WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_layouts SET preset_name='preset-'||id::text WHERE preset_name IS NULL;
UPDATE brewcraft_3d.brewcraft_recipes SET shop_slug='legacy-'||id::text WHERE shop_slug IS NULL;
UPDATE brewcraft_3d.brewcraft_recipes SET recipe_key='r-'||id::text WHERE recipe_key IS NULL;
UPDATE brewcraft_3d.brewcraft_recipes SET name='Menu' WHERE name IS NULL;
-- user_id: isi dari user_accounts hanya jika Anda punya pemetaan yang pasti, contoh:
--   UPDATE brewcraft_3d.brewcraft_saves s SET user_id=u.id FROM public.user_accounts u
--   WHERE s.user_id IS NULL AND u.username = s.shop_name;

-- 5) Indeks unik + view leaderboard
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_saves_slug_uq ON brewcraft_3d.brewcraft_saves (shop_slug);
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_daily_logs_uq ON brewcraft_3d.brewcraft_daily_logs (shop_slug, game_day);
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_leaderboard_slug_uq ON brewcraft_3d.brewcraft_leaderboard (shop_slug);
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_layouts_uq ON brewcraft_3d.brewcraft_layouts (shop_slug, preset_name);
CREATE UNIQUE INDEX IF NOT EXISTS brewcraft_recipes_uq ON brewcraft_3d.brewcraft_recipes (shop_slug, recipe_key);
CREATE INDEX IF NOT EXISTS brewcraft_leaderboard_nw_idx ON brewcraft_3d.brewcraft_leaderboard (net_worth DESC);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['brewcraft_saves','brewcraft_layouts','brewcraft_recipes','brewcraft_daily_logs','brewcraft_leaderboard','brewcraft_staff','brewcraft_equipment','brewcraft_cash_ledger'] LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON brewcraft_3d.%I (user_id)', t||'_user_idx', t);
  END LOOP;
END $$;
CREATE OR REPLACE VIEW brewcraft_3d.v_global_leaderboard AS
  SELECT shop_name, net_worth, reputation, game_day, scenario FROM brewcraft_3d.brewcraft_leaderboard ORDER BY net_worth DESC LIMIT 100;

-- 6) FK opsional ke user_accounts (NOT VALID agar data lama tidak gagal)
DO $$
BEGIN
  IF to_regclass('public.user_accounts') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='brewcraft_saves_user_fk') THEN
    BEGIN
      ALTER TABLE brewcraft_3d.brewcraft_saves ADD CONSTRAINT brewcraft_saves_user_fk
        FOREIGN KEY (user_id) REFERENCES public.user_accounts(id) ON DELETE SET NULL NOT VALID;
    EXCEPTION WHEN others THEN RAISE NOTICE 'FK dilewati: %', SQLERRM; END;
  END IF;
END $$;

-- 7) RLS (lihat catatan: sesi situs memakai cookie kustom, bukan Supabase Auth)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['brewcraft_saves','brewcraft_layouts','brewcraft_recipes','brewcraft_daily_logs','brewcraft_leaderboard','brewcraft_staff','brewcraft_equipment','brewcraft_cash_ledger'] LOOP
    EXECUTE format('ALTER TABLE brewcraft_3d.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_read', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON brewcraft_3d.%I', t||'_update', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR SELECT TO anon, authenticated USING (true)', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR INSERT TO anon, authenticated WITH CHECK (length(coalesce(shop_slug,'''')) BETWEEN 3 AND 40)', t||'_insert', t);
    EXECUTE format('CREATE POLICY %I ON brewcraft_3d.%I FOR UPDATE TO anon, authenticated USING (length(coalesce(shop_slug,'''')) BETWEEN 3 AND 40) WITH CHECK (length(coalesce(shop_slug,'''')) BETWEEN 3 AND 40)', t||'_update', t);
  END LOOP;
END $$;
GRANT USAGE ON SCHEMA brewcraft_3d TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA brewcraft_3d TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA brewcraft_3d TO anon, authenticated;

COMMIT;
-- Setelah selesai: Supabase > Settings > API > Exposed schemas > tambahkan brewcraft_3d.

/* ===== DISCOVERY (jalankan dulu, lalu sesuaikan mapping di atas) =====
SELECT table_schema, table_name, string_agg(column_name, ', ' ORDER BY ordinal_position) AS kolom
FROM information_schema.columns
WHERE table_schema IN ('stagecraft_3d','brewcraft_3d','public')
  AND table_name !~ '^(user_accounts)$'
GROUP BY 1,2 ORDER BY 1,2;
*/
