#!/usr/bin/env node
/* Membuat tiga pintu masuk dari scripts/shell.template.html:
 *   login/index.html  → /login   (hanya form masuk; mengalihkan sesuai peran)
 *   portal/index.html → /portal  (pengguna)
 *   admin/index.html  → /admin   (admin & developer)
 * Jalankan: node scripts/gen-entries.mjs  (setelah mengubah template). */
import fs from 'node:fs';
const T = fs.readFileSync(new URL('./shell.template.html', import.meta.url), 'utf8');
const S = n => `<script src="/assets/${n}.js"></script>`;
const common = ['ms-receipt', 'portal-core', 'portal-user', 'portal-help', 'portal-extra', 'portal-pro', 'portal-ai'];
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
mk('login', 'Masuk · MindHUB', ['portal-core'], '', h => {
  h = h.replace(/<div id="app" class="hide">[\s\S]*?\n<\/div>\n\n?(?=<script)/, '');
  return h.replace('<main id="auth">', `<main id="auth">
 <section class="ahero"><div class="brand" style="padding:0"><i>🧠</i><div>MindHUB<div style="font-size:11px;font-weight:600;opacity:.8">Mindspace Studio</div></div></div>
  <h1>Satu pintu untuk lisensi, backup, dan bisnis Anda.</h1>
  <p>Masuk sekali — Anda otomatis diarahkan ke portal pengguna atau panel admin sesuai peran akun.</p>
  <ul><li>🔑 Kelola perangkat &amp; lisensi userscript</li><li>☁️ Backup cloud &amp; pemulihan data</li><li>✨ Asisten AI untuk ringkasan &amp; saran</li><li>🛡️ Keamanan akun &amp; riwayat aktivitas</li></ul>
  <div class="ahp"><span>🧑‍💻 Pengguna → <b>/portal</b></span><span>🛠️ Admin / Developer → <b>/admin</b></span></div></section>`);
});
console.log('OK: login, portal, admin');
