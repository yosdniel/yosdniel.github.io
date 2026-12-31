import { embedText, indexPost, semanticPosts, backfill } from '../api/_lib/forum-embed.js';
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n); };
const vec = Array.from({ length: 768 }, (_, i) => (i % 7) / 10);

// tanpa kunci: tidak ada panggilan jaringan, hasil null
delete process.env.GEMINI_API_KEY;
let calls = 0; const noNet = async () => { calls++; return { ok: true, json: async () => ({}) }; };
ok('tanpa kunci embedding null', (await embedText('halo', 'RETRIEVAL_QUERY', noNet)) === null);
ok('tanpa kunci tidak memanggil jaringan', calls === 0);

process.env.GEMINI_API_KEY = 'uji';
const good = async () => ({ ok: true, json: async () => ({ embedding: { values: vec } }) });
ok('embedding valid 768 dimensi', (await embedText('halo', 'RETRIEVAL_QUERY', good)).length === 768);
const bad = async () => ({ ok: true, json: async () => ({ embedding: { values: [1, 2] } }) });
ok('dimensi salah ditolak', (await embedText('halo', 'RETRIEVAL_QUERY', bad)) === null);
const down = async () => { throw new Error('putus'); };
ok('galat jaringan ditelan', (await embedText('halo', 'RETRIEVAL_QUERY', down)) === null);
const st = async (u, o) => { const b = JSON.parse(o.body); ok('model dan taskType benar', /gemini-embedding-001/.test(u) && b.taskType === 'RETRIEVAL_DOCUMENT' && b.outputDimensionality === 768); return { ok: true, json: async () => ({ embedding: { values: vec } }) }; };
await embedText('x', 'RETRIEVAL_DOCUMENT', st);

// sb tiruan
const log = {};
const sb = {
  from: () => ({ update: (v) => ({ eq: async (c, id) => { log.upd = { v, id }; return { error: null }; } }),
    select: () => ({ is: () => ({ order: () => ({ limit: async () => ({ data: [{ id: 9, content: 'isi' }], error: null }) }) }), }) }),
  rpc: async (name, args) => { log.rpc = { name, args }; return { data: [{ id: 1, discussion_id: 2, number: 3, content: 'x', username: 'a', created_at: 'z', score: 0.9 }], error: null }; }
};
ok('indexPost menyimpan embedding', (await indexPost(sb, 9, 'isi', good)) === true && log.upd.id === 9 && typeof log.upd.v.embedding === 'string' && log.upd.v.embedding.startsWith('['));
ok('semanticPosts memanggil RPC dengan ambang', (await semanticPosts(sb, 'reset', 8, good)).length === 1 && log.rpc.name === 'match_forum_posts' && log.rpc.args.min_score === 0.62);
delete process.env.GEMINI_API_KEY;
ok('semanticPosts kosong tanpa kunci', (await semanticPosts(sb, 'reset', 8, good)).length === 0);
process.env.GEMINI_API_KEY = 'uji';
const bf = await backfill(sb, 500, good);
ok('backfill membatasi batch dan melaporkan hasil', bf.done === 1 && bf.error === false);
console.log(`${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
