/** Pengiriman email + template premium (satu pembangun, banyak jenis). */
import nodemailer from 'nodemailer';
import { ApiError } from './core.js';

const LOGO = 'https://raw.githubusercontent.com/yosdniel/yosdniel.github.io/refs/heads/main/assets/favicon512.png';
const PORTAL = process.env.PORTAL_URL || 'https://www.minduniverse.id/login';
const PAYMENT_URL = process.env.PAYMENT_URL || 'https://www.minduniverse.id/payment';
const FORUM_URL = process.env.FORUM_URL || 'https://www.minduniverse.id/forum';

export const escapeHtml = (v = '') => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function smtpConfig() {
  const user = process.env.EMAIL_ID || process.env.SMTP_USER;
  const pass = process.env.EMAIL_PASS || process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST || 'login.masuk.email';
  const port = Number(process.env.SMTP_PORT || 465);
  if (!user || !pass) throw new ApiError(500, 'SERVER_MISCONFIGURED', 'Layanan email belum dikonfigurasi.');
  if (![465, 587].includes(port)) throw new ApiError(500, 'SERVER_MISCONFIGURED', 'SMTP_PORT harus 465 atau 587.');
  return { host, port, secure: port === 465, user, pass, sender: process.env.SMTP_FROM || user };
}

let _tx = null, _txKey = '';
function transporter() {
  const c = smtpConfig();
  const key = `${c.host}:${c.port}:${c.user}`;
  if (_tx && _txKey === key) return { tx: _tx, c };
  if (_tx) { try { _tx.close(); } catch { /* noop */ } }
  _tx = nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.secure, auth: { user: c.user, pass: c.pass },
    pool: true, maxConnections: 2, maxMessages: 50,
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 25000,
    ...(c.port === 587 ? { requireTLS: true } : {})
  });
  _txKey = key;
  return { tx: _tx, c };
}

const transient = e => ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNRESET', 'EDNS'].includes(e?.code) || (e?.responseCode >= 400 && e?.responseCode < 500);

export async function sendMail({ to, subject, text, html }) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { tx, c } = transporter();
      const r = await tx.sendMail({ from: `"MindHUB Portal" <${c.sender}>`, to: String(to).trim(), subject, text: text.trim(), html });
      console.log('SMTP OK:', { messageId: r.messageId, accepted: r.accepted, rejected: r.rejected });
      return r;
    } catch (e) {
      lastErr = e;
      console.error('SMTP ERROR:', { attempt, code: e.code, responseCode: e.responseCode, message: e.message });
      if (e instanceof ApiError || !transient(e)) break;
      await new Promise(r => setTimeout(r, 400 * 2 ** attempt));
    }
  }
  throw new ApiError(502, 'MAIL_FAILED', 'Gagal mengirim email. Coba lagi beberapa saat lagi.');
}

const THEMES = {
  indigo: { a: '#6366f1', b: '#a855f7', fg: '#818cf8', code: '#4f46e5' },
  amber: { a: '#f59e0b', b: '#ea580c', fg: '#d97706', code: '#d97706' },
  emerald: { a: '#10b981', b: '#06b6d4', fg: '#059669', code: '#059669' },
  rose: { a: '#f43f5e', b: '#f97316', fg: '#e11d48', code: '#e11d48' }
};

/** Pembangun template: mendukung mode terang & gelap, aman untuk Gmail/Outlook/handphone. */
function render({ tone = 'indigo', badge, title, intro, code, codeLabel, rows = [], cta, note, preheader = '' }) {
  const t = THEMES[tone] || THEMES.indigo;
  const rowsHtml = rows.length ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="box" style="margin:0 0 20px;border-radius:14px;border:1px solid #e2e8f0;">${rows.map(([k, v], i) => `<tr><td style="padding:11px 16px;font-size:12px;color:#64748b;${i ? 'border-top:1px solid #e2e8f0;' : ''}" class="muted">${escapeHtml(k)}</td><td align="right" style="padding:11px 16px;font-size:13px;font-weight:700;${i ? 'border-top:1px solid #e2e8f0;' : ''}" class="strong">${escapeHtml(v)}</td></tr>`).join('')}</table>` : '';
  const codeHtml = code ? `<div class="box" style="border:1px solid #e2e8f0;border-radius:16px;padding:22px 12px;text-align:center;margin:0 0 20px;background:#f8fafc;">
<div class="muted" style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#64748b;margin-bottom:10px;">${escapeHtml(codeLabel || 'Kode OTP')}</div>
<div style="font-family:'Courier New',monospace;font-size:38px;font-weight:800;letter-spacing:12px;color:${t.code};padding-left:12px;user-select:all;">${escapeHtml(code)}</div>
<div class="muted" style="font-size:11px;color:#94a3b8;margin-top:10px;">Berlaku 5 menit • tekan lama untuk menyalin • jangan bagikan ke siapa pun</div></div>` : '';
  const ctaHtml = cta ? `<div style="text-align:center;margin:0 0 20px;"><a href="${escapeHtml(cta.url)}" style="display:inline-block;background:linear-gradient(135deg,${t.a},${t.b});color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:12px;">${escapeHtml(cta.label)}</a></div>` : '';
  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(title)}</title>
<style>
:root{color-scheme:light dark}
@media (prefers-color-scheme:dark){
 .bg{background:#020617!important}.card{background:#0f172a!important;border-color:#1e293b!important}
 .h{color:#ffffff!important}.p{color:#94a3b8!important}.strong{color:#f8fafc!important}.muted{color:#94a3b8!important}
 .box{background:#020617!important;border-color:#334155!important}.foot{color:#64748b!important}
}
@media (max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}}
</style></head>
<body class="bg" style="margin:0;padding:0;background:#f1f5f9;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || title)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="bg" style="background:#f1f5f9;padding:32px 10px;"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="card" style="max-width:540px;background:#ffffff;border:1px solid #e2e8f0;border-radius:22px;overflow:hidden;box-shadow:0 20px 40px rgba(15,23,42,.12);">
<tr><td style="height:5px;background:linear-gradient(90deg,${t.a},${t.b});font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td class="pad" style="padding:28px 32px 8px;"><table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td style="padding-right:12px;vertical-align:middle;"><img src="${LOGO}" alt="MindHUB" width="42" height="42" style="display:block;border-radius:12px;"></td>
<td style="vertical-align:middle;"><div class="h" style="font-size:19px;font-weight:800;color:#0f172a;letter-spacing:-.4px;line-height:1.2;">MindHUB</div><div style="font-size:10.5px;font-weight:700;color:${t.fg};letter-spacing:1px;text-transform:uppercase;">Mindspace Studio</div></td></tr></table></td></tr>
<tr><td class="pad" style="padding:14px 32px 30px;">
<div style="display:inline-block;border:1px solid ${t.a}55;background:${t.a}14;border-radius:10px;padding:5px 12px;margin-bottom:16px;"><span style="color:${t.fg};font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(badge)}</span></div>
<h1 class="h" style="margin:0 0 10px;font-size:23px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#0f172a;">${escapeHtml(title)}</h1>
<p class="p" style="margin:0 0 22px;font-size:14px;line-height:1.65;color:#475569;">${intro}</p>
${codeHtml}${rowsHtml}${ctaHtml}
<p class="muted" style="margin:0;font-size:12px;line-height:1.55;color:#64748b;">${note || ''}</p></td></tr>
<tr><td class="pad" style="padding:0 32px;"><div style="border-top:1px solid #e2e8f0;"></div></td></tr>
<tr><td class="pad foot" style="padding:20px 32px 6px;text-align:center;">
<table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto;"><tr>
<td style="padding:0 10px;"><a href="${PORTAL}" style="font-size:12px;font-weight:700;color:${t.fg};text-decoration:none;">Portal</a></td>
<td style="padding:0 10px;"><a href="${FORUM_URL}" style="font-size:12px;font-weight:700;color:${t.fg};text-decoration:none;">Forum</a></td>
<td style="padding:0 10px;"><a href="${PAYMENT_URL}" style="font-size:12px;font-weight:700;color:${t.fg};text-decoration:none;">Pembayaran</a></td>
<td style="padding:0 10px;"><a href="${PORTAL}" style="font-size:12px;font-weight:700;color:${t.fg};text-decoration:none;">Bantuan</a></td>
</tr></table></td></tr>
<tr><td class="pad foot" style="padding:14px 32px 28px;text-align:center;font-size:11px;line-height:1.7;color:#94a3b8;">
<img src="${LOGO}" alt="" width="22" height="22" style="display:inline-block;border-radius:6px;vertical-align:middle;margin-right:6px;opacity:.85;"><span style="vertical-align:middle;font-weight:700;color:#64748b;">Mindspace Studio</span><br>
Anda menerima email ini karena ada aktivitas atau permintaan pada akun MindHUB Anda.<br>
Demi keamanan, tim kami tidak pernah meminta password atau kode OTP melalui email, chat, atau telepon.<br>
<span style="color:#cbd5e1;">© ${new Date().getFullYear()} Mindspace Studio. Semua hak dilindungi.</span></td></tr>
</table></td></tr></table></body></html>`;
}

const strip = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
const nama = u => escapeHtml(u || 'Pengguna');

export const mailVerification = ({ to, code, username }) => sendMail({
  to, subject: 'Selamat datang di MindHUB: verifikasi akun Anda',
  text: `Halo ${username || 'Pengguna'},\n\nSelamat datang di MindHUB. Gunakan kode berikut untuk mengaktifkan akun Anda:\n\n${code}\n\nKode berlaku 5 menit dan hanya bisa dipakai sekali.\nJika Anda tidak merasa mendaftar, abaikan email ini. Tidak ada tindakan lanjutan yang diperlukan.\n\nMindspace Studio`,
  html: render({ tone: 'indigo', badge: '📩 Verifikasi Akun', title: `Selamat datang, ${username || 'Pengguna'}!`, preheader: `Kode verifikasi Anda: ${code}. Berlaku 5 menit.`,
    intro: `Terima kasih telah bergabung di <b>MindHUB</b>. Masukkan kode berikut untuk mengaktifkan akun dan memverifikasi alamat email Anda.`, code, codeLabel: 'Kode verifikasi · berlaku 5 menit',
    note: 'Tidak merasa mendaftar? Abaikan email ini. Akun tidak akan aktif tanpa kode ini.' })
});

export const mailReset = ({ to, code, username }) => sendMail({
  to, subject: 'Reset password akun MindHUB Anda',
  text: `Halo ${username || 'Pengguna'},\n\nKami menerima permintaan untuk mengatur ulang password akun MindHUB Anda. Gunakan kode berikut:\n\n${code}\n\nKode berlaku 5 menit.\nJika Anda tidak meminta reset, abaikan email ini. Password Anda tidak akan berubah.\n\nDemi keamanan, jangan bagikan kode ini kepada siapa pun, termasuk tim kami.\n\nMindspace Studio`,
  html: render({ tone: 'amber', badge: '🔑 Reset Password', title: `Halo, ${username || 'Pengguna'}`, preheader: `Kode reset password: ${code}. Berlaku 5 menit.`,
    intro: 'Kami menerima permintaan untuk mengatur ulang password akun MindHUB Anda. Masukkan kode berikut di portal untuk membuat password baru.', code, codeLabel: 'Kode reset · berlaku 5 menit',
    note: 'Bukan Anda yang meminta? Abaikan email ini. Password Anda tetap aman. Jangan bagikan kode ini kepada siapa pun.' })
});

export const mailChangeEmail = ({ to, code, username }) => sendMail({
  to, subject: 'Konfirmasi alamat email baru MindHUB',
  text: `Halo ${username || 'Pengguna'},\n\nAnda meminta untuk menjadikan alamat ini sebagai email akun MindHUB. Konfirmasi dengan kode berikut:\n\n${code}\n\nKode berlaku 5 menit. Jika Anda tidak meminta perubahan ini, abaikan email ini.\n\nMindspace Studio`,
  html: render({ tone: 'emerald', badge: '✉️ Ganti Email', title: 'Konfirmasi email baru Anda', preheader: `Kode konfirmasi: ${code}. Berlaku 5 menit.`,
    intro: `Halo <b>${nama(username)}</b>, masukkan kode berikut di portal untuk menjadikan alamat ini sebagai email akun Anda.`, code, codeLabel: 'Kode konfirmasi · berlaku 5 menit',
    note: 'Bukan Anda yang meminta? Abaikan email ini, alamat email lama Anda tetap berlaku.' })
});

/** Pengingat masa aktif lisensi (teks dan HTML). items: [{ name, days, exp }]. */
export const mailLicenseReminder = ({ to, username, items }) => {
  const list = (items || []).slice(0, 10);
  const minDays = Math.min(...list.map(d => d.days));
  const urgent = minDays <= 1;
  const subject = minDays === 0 ? 'Lisensi MindHUB berakhir hari ini' : minDays === 1 ? 'Lisensi MindHUB berakhir besok' : `Lisensi MindHUB berakhir ${minDays} hari lagi`;
  const when = d => (d.days === 0 ? 'berakhir hari ini' : `berakhir ${d.days} hari lagi`) + (d.exp ? ` (${d.exp})` : '');
  return sendMail({
    to, subject,
    text: `Halo ${username || 'Pengguna'},\n\nLisensi berikut akan segera berakhir:\n${list.map(d => `- ${d.name}: ${when(d)}`).join('\n')}\n\nAgar layanan tidak terhenti, perpanjang lisensi melalui halaman pembayaran:\n${PAYMENT_URL}\n\nSudah memperpanjang? Abaikan email ini.\n\nMindspace Studio`,
    html: render({ tone: urgent ? 'rose' : 'amber', badge: '⏰ Pengingat Lisensi', title: 'Lisensi Anda akan segera berakhir', preheader: subject,
      intro: `Halo <b>${nama(username)}</b>, berikut lisensi yang masa aktifnya tinggal sebentar. Perpanjang sebelum berakhir agar layanan tidak terputus.`,
      rows: list.map(d => [d.name, d.days === 0 ? 'Hari ini' : `${d.days} hari lagi`]),
      cta: { label: 'Perpanjang Lisensi', url: PAYMENT_URL }, note: 'Sudah memperpanjang? Abaikan email ini.' })
  });
};

export const mailWelcome = ({ to, username }) => sendMail({
  to, subject: 'Akun MindHUB Anda sudah aktif',
  text: `Halo ${username},\n\nEmail Anda sudah terverifikasi dan akun MindHUB siap digunakan.\n\nMulai dari sini:\n- Masuk ke portal: ${PORTAL}\n- Tautkan perangkat dan aktifkan masa trial dari menu Layanan Saya\n- Bergabung di forum untuk bertanya dan berbagi pengalaman\n\nButuh bantuan? Buka menu Bantuan di portal.\n\nMindspace Studio`,
  html: render({ tone: 'emerald', badge: '🎉 Akun Aktif', title: `Selamat datang, ${username}`,
    intro: 'Email Anda sudah terverifikasi dan akun siap digunakan. Tautkan perangkat, aktifkan trial, dan jelajahi forum untuk mendapatkan bantuan dari komunitas dan MindAI.',
    cta: { label: 'Buka Portal MindHUB', url: PORTAL }, note: 'Butuh bantuan? Hubungi admin lewat menu Bantuan di portal.' })
});

/** Email keamanan: perangkat baru, perangkat dilepas, password diganti. */
export function mailSecurity({ to, username, kind, info = {} }) {
  const when = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB';
  const map = {
    device_linked: { tone: 'indigo', badge: '🔗 Perangkat Baru', subject: 'Perangkat baru ditautkan ke akun MindHUB', title: 'Perangkat baru ditautkan', intro: 'Perangkat baru saja ditautkan ke akun Anda. Jika ini Anda, tidak perlu tindakan apa pun. Jika tidak, lepaskan perangkat itu dari menu Layanan Saya dan segera ganti password.' },
    device_unlinked: { tone: 'amber', badge: '🔌 Perangkat Dilepas', subject: 'Perangkat dilepas dari akun MindHUB', title: 'Perangkat dilepas dari akun', intro: 'Sebuah perangkat baru saja dilepas dari akun Anda. Jika bukan Anda yang melakukannya, segera ganti password dan periksa halaman Keamanan.' },
    password_changed: { tone: 'rose', badge: '🔒 Password Diubah', subject: 'Password akun MindHUB Anda telah diubah', title: 'Password akun Anda telah diubah', intro: 'Password akun Anda baru saja diubah dan semua sesi lain sudah dikeluarkan demi keamanan. Jika bukan Anda, segera lakukan reset password.' },
    new_login: { tone: 'indigo', badge: '🔐 Login Baru', subject: 'Login baru ke akun MindHUB', title: 'Login dari perangkat yang belum dikenal', intro: 'Akun Anda baru saja login dari browser atau jaringan yang belum pernah dipakai sebelumnya. Jika ini Anda, tidak perlu tindakan apa pun. Jika bukan, segera ganti password dan keluarkan semua sesi dari halaman Keamanan.' },
    email_changed: { tone: 'rose', badge: '✉️ Email Diubah', subject: 'Alamat email akun MindHUB Anda diubah', title: 'Alamat email akun diubah', intro: 'Alamat email akun Anda baru saja diganti. Jika bukan Anda yang melakukannya, segera hubungi admin lewat menu Bantuan.' }
  };
  const m = map[kind];
  if (!m) return Promise.resolve();
  const rows = [['Waktu', when], ...(info.device_id ? [['Device ID', info.device_id]] : []), ...(info.ip ? [['Alamat IP', info.ip]] : [])];
  const html = render({ tone: m.tone, badge: m.badge, title: m.title, intro: `${m.intro}`, rows,
    cta: { label: 'Tinjau Keamanan Akun', url: PORTAL }, note: 'Bukan Anda? Segera ubah password lewat menu Lupa Password dan hubungi admin.' });
  return sendMail({ to, subject: m.subject, text: strip(`${m.intro}\n${rows.map(r => r.join(': ')).join('\n')}\nBukan Anda? Segera ubah password.`), html });
}
