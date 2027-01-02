-- Lencana quest forum tambahan. Digabung dengan definisi yang sudah ada (id yang sama tidak ditimpa).
-- Lencana Verifikasi tetap manual (tidak ada quest), sehingga tetap yang paling eksklusif.
insert into public.app_settings (key, value, updated_by)
values ('forum_badge_defs', '[
 {"id":"pemandu","name":"Pemandu","icon":"thumbtack","desc":"Menulis 3 diskusi bertag Panduan resmi.","rarity":"rare","quest":{"metric":"guides","min":3}},
 {"id":"penjawab-terbaik","name":"Penjawab Terbaik","icon":"medal","desc":"Jawabannya ditandai terbaik 10 kali.","rarity":"epic","quest":{"metric":"best","min":10}},
 {"id":"pemecah-masalah","name":"Pemecah Masalah","icon":"brain","desc":"Menulis 5 diskusi yang ditandai Terjawab.","rarity":"rare","quest":{"metric":"solved","min":5}},
 {"id":"kontributor","name":"Kontributor Aktif","icon":"star","desc":"Menulis 50 post di forum.","rarity":"rare","quest":{"metric":"posts","min":50}}
]'::jsonb, 'migration')
on conflict (key) do update set value = (
  select coalesce(jsonb_agg(e order by ord), '[]'::jsonb) from (
    select distinct on (elem->>'id') elem as e, ord
    from jsonb_array_elements(coalesce(app_settings.value, '[]'::jsonb) || excluded.value) with ordinality as t(elem, ord)
    order by elem->>'id', ord
  ) x
), updated_at = now();
