-- Tambahan tag forum. Aman dijalankan ulang (on conflict do nothing).
insert into public.forum_tags (id,name,description,color,icon,position) values
 ('terjawab','Terjawab','Pertanyaan yang sudah dijawab dan dikonfirmasi.','#10b981','✅',5),
 ('sudah-diuji','Sudah diuji','Solusi yang sudah diuji langsung oleh pengguna atau moderator.','#0ea5e9','🧪',6),
 ('panduan-resmi','Panduan resmi','Panduan yang ditulis atau diperiksa tim MindHUB.','#6366f1','📌',7),
 ('perlu-perhatian','Perlu perhatian','Informasi yang mungkin sudah tidak berlaku, misalnya setelah pembaruan.','#f97316','⚠️',8),
 ('login-akun','Login & akun','Masalah login, password, OTP, dan pemulihan akun.','#8b5cf6','🔑',9),
 ('userscript','Userscript','Pemasangan, pembaruan, dan pemakaian userscript.','#14b8a6','🧩',10),
 ('pembayaran','Pembayaran','Pertanyaan seputar QRIS, paket, dan perpanjangan lisensi.','#f59e0b','💳',11),
 ('perangkat','Perangkat','Penautan, pelepasan, dan pindah perangkat.','#64748b','📱',12),
 ('laporan-bug','Laporan bug','Masalah yang ditemukan beserta cara mengulanginya.','#ef4444','🐞',13),
 ('bantuan-cepat','Bantuan cepat','Pertanyaan singkat yang bisa dijawab cepat.','#22c55e','🤝',14)
on conflict (id) do nothing;
