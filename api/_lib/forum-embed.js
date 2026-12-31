// Pencarian semantik forum: embedding Gemini + pgvector.
// Semua pemanggilan bersifat best-effort: bila kunci, tabel, atau fungsi belum siap,
// hasil kosong dan pencarian kata kunci tetap berjalan.
const MODEL = 'gemini-embedding-001';
const DIM = 768;
const MIN_SCORE = 0.62;

function key() { return (process.env.GEMINI_API_KEY || '').trim(); }

// Mengubah teks menjadi vektor. Mengembalikan null bila gagal.
export async function embedText(text, taskType, fetchImpl = fetch) {
  const k = key();
  if (!k || !text) return null;
  try {
    const r = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:embedContent?key=${encodeURIComponent(k)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: `models/${MODEL}`, content: { parts: [{ text: String(text).slice(0, 6000) }] }, taskType, outputDimensionality: DIM }),
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) return null;
    const j = await r.json();
    const v = j && j.embedding && j.embedding.values;
    return Array.isArray(v) && v.length === DIM ? v : null;
  } catch (e) { return null; }
}

const toPg = v => '[' + v.map(x => Number(x).toFixed(6)).join(',') + ']';

// Menyimpan embedding untuk satu postingan. Dipanggil setelah postingan dibuat.
export async function indexPost(sb, postId, content, fetchImpl) {
  const v = await embedText(content, 'RETRIEVAL_DOCUMENT', fetchImpl);
  if (!v) return false;
  const { error } = await sb.from('forum_posts').update({ embedding: toPg(v) }).eq('id', postId);
  return !error;
}

// Mencari postingan berdasarkan makna. Mengembalikan baris dengan skor, sudah terurut.
export async function semanticPosts(sb, q, limit = 8, fetchImpl) {
  const v = await embedText(q, 'RETRIEVAL_QUERY', fetchImpl);
  if (!v) return [];
  const { data, error } = await sb.rpc('match_forum_posts', { query_embedding: toPg(v), match_count: limit, min_score: MIN_SCORE });
  if (error) return [];
  return data || [];
}

// Mengisi embedding untuk postingan lama yang belum punya. Dijalankan developer dari admin.
export async function backfill(sb, limit = 20, fetchImpl) {
  const { data, error } = await sb.from('forum_posts').select('id,content').is('embedding', null).order('id', { ascending: true }).limit(Math.max(1, Math.min(100, limit)));
  if (error) return { done: 0, left: null, error: true };
  let done = 0;
  for (const p of data || []) { if (await indexPost(sb, p.id, p.content, fetchImpl)) done++; }
  const { count } = await sb.from('forum_posts').select('id', { count: 'exact', head: true }).is('embedding', null);
  return { done, left: count ?? null, error: false };
}

// Mengembalikan baris postingan yang mirip dengan vektor yang sudah dihitung.
export async function matchPosts(sb, v, limit = 10, minScore = MIN_SCORE) {
  if (!v) return [];
  const { data, error } = await sb.rpc('match_forum_posts', { query_embedding: toPg(v), match_count: limit, min_score: minScore });
  if (error) return [];
  return data || [];
}
