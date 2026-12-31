// Penandaan otomatis untuk moderator. Hanya MEMBUAT LAPORAN; tidak pernah menyembunyikan
// atau menghapus postingan. Keputusan tetap di tangan moderator.
export const TRIAGE_REPORTER = 'mindai-guard';

const RULES = [
  { re: /(?:\+?62|\b0)8\d{8,11}\b/, why: 'nomor telepon' },
  { re: /\b[\w.+-]+@[\w-]+\.[\w.]{2,}\b/, why: 'alamat email' },
  { re: /\b\d{16}\b/, why: 'kemungkinan NIK' },
  { re: /\b(?:kata\s*sandi|password|sandi)\s*[:=]\s*\S+/i, why: 'kata sandi tertulis' }
];

// Mengembalikan { reason, detail } bila ada yang perlu ditinjau moderator, selain itu null.
export function triage(content) {
  const text = String(content || '');
  const hits = RULES.filter(r => r.re.test(text)).map(r => r.why);
  if (!hits.length) return null;
  return { reason: 'lainnya', detail: `Ditandai otomatis: ${hits.join(', ')}. Mohon ditinjau moderator.` };
}

// Menyimpan laporan otomatis untuk post. Best-effort: galat tidak menggagalkan posting.
export async function autoFlag(sb, postId, content) {
  const t = triage(content);
  if (!t) return false;
  try {
    const { data: ex } = await sb.from('forum_flags').select('id').eq('post_id', postId).eq('reporter', TRIAGE_REPORTER).eq('status', 'open').limit(1);
    if (ex && ex.length) return false;
    const { error } = await sb.from('forum_flags').insert({ post_id: postId, reporter: TRIAGE_REPORTER, reason: t.reason, detail: t.detail });
    return !error;
  } catch (e) { return false; }
}
