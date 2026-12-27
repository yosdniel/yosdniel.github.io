#!/usr/bin/env node
/* Membuat tiga pintu masuk dari scripts/shell.template.html:
 *   login/index.html  → /login   (hanya form masuk; mengalihkan sesuai peran)
 *   portal/index.html → /portal  (pengguna)
 *   admin/index.html  → /admin   (admin & developer)
 * Jalankan: node scripts/gen-entries.mjs  (setelah mengubah template). */
import fs from 'node:fs';
const T = fs.readFileSync(new URL('./shell.template.html', import.meta.url), 'utf8');
import crypto from 'node:crypto';
/* cache-busting otomatis: ?v=<hash isi file> agar browser/CDN selalu memakai JS terbaru */
const hv = n => { try { return crypto.createHash('md5').update(fs.readFileSync(new URL(`../assets/${n}.js`, import.meta.url))).digest('hex').slice(0, 8); } catch { return '0'; } };
const S = n => `<script src="/assets/${n}.js?v=${hv(n)}"></script>`;
const common = ['ms-receipt', 'portal-core', 'ms-motion', 'ms-shell', 'portal-user', 'portal-help', 'portal-extra', 'portal-pro', 'portal-ai'];
const adminOnly = ['portal-admin', 'portal-ops', 'portal-integrity', 'portal-links', 'portal-autopilot'];
const mk = (mode, title, scripts, head, edit = x => x) => {
  let h = T.replace('{{BODYCLS}}', mode === 'login' ? 'login-page' : '').replace('{{TITLE}}', title).replace('{{HEAD}}', head).replace('{{MODE}}', mode).replace('{{SCRIPTS}}', scripts.map(S).join('\n'));
  h = edit(h);
  fs.mkdirSync(new URL(`../${mode}`, import.meta.url), { recursive: true });
  fs.writeFileSync(new URL(`../${mode}/index.html`, import.meta.url), h);
};
const hide = '<style>#auth{display:none}</style><meta name="robots" content="noindex">';
mk('portal', 'Portal · MindHUB', [...common, 'portal-dash'], hide);
mk('admin', 'Admin · MindHUB', [...common, ...adminOnly, 'portal-dash'], hide);
mk('login', 'Masuk · MindHUB', ['portal-core', 'ms-motion', 'ms-shell'], '', h => {
  h = h.replace(/<div id="app" class="hide">[\s\S]*?\n<\/div>\n\n?(?=<script)/, '');
  return h.replace('<main id="auth">', `<main id="auth">
 <section class="ahero"><div class="brand" style="padding:0"><i>.</i><div>MindHUB<div style="font:500 11px IBM Plex Mono,monospace;color:var(--ac)">MINDSPACE STUDIO</div></div></div>
  <h1>Satu pintu untuk lisensi, backup, dan bisnis Anda.</h1>
  <p>Masuk untuk mengelola lisensi, backup, dan aktivitas akun Anda.</p>
  <ul><li>01 &nbsp; Kelola perangkat &amp; lisensi userscript</li><li>02 &nbsp; Backup cloud &amp; pemulihan data</li><li>03 &nbsp; Asisten AI untuk ringkasan &amp; saran</li><li>04 &nbsp; Keamanan akun &amp; riwayat aktivitas</li></ul></section>`);
});
console.log('OK: login, portal, admin');
