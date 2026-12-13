import crypto from 'crypto';
process.env.GEMINI_API_KEY='k';process.env.JWT_SECRET='s'.repeat(40);
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(p)=>{const h=b64({alg:'HS256',typ:'JWT'}),pl=b64(Object.assign({exp:Math.floor(Date.now()/1000)+600},p));return `${h}.${pl}.`+crypto.createHmac('sha256',process.env.JWT_SECRET).update(h+'.'+pl).digest('base64url')};
let sent=null,reply;
globalThis.fetch=async(u,o)=>{sent=JSON.parse(o.body);return{ok:true,status:200,text:async()=>JSON.stringify({candidates:[{content:{parts:reply}}]})}};
const {default:h}=await import('../api/ai-support.js');
const call=async(body,tok)=>{let st,out;await h({method:'POST',headers:{authorization:'Bearer '+tok},body},{setHeader(){},status(c){st=c;return this},json(o){out=o;return this},end(){return this}});return{st,out}};
let f=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)f++};
const U={role:'user',parts:[{text:'halo'}]};
reply=[{functionCall:{name:'ringkasan_data',args:{}}}];
let r=await call({mode:'agent',scope:'userscript',contents:[U],tools:[{name:'ringkasan_data',description:'x'},{name:'hapus_semua',description:'bahaya'}]},jwt({sub:'1',username:'a',role:'user'}));
ok('tool call diteruskan',r.st===200&&r.out.calls[0].name==='ringkasan_data');
ok('alat di luar allowlist tidak dikirim ke model',sent.tools[0].functionDeclarations.length===1);
r=await call({mode:'agent',scope:'userscript',contents:[U],tools:[{name:'usulkan_isi_form',description:'x'},{name:'diagnosa_halaman',description:'x'},{name:'baca_form_halaman',description:'x'}]},jwt({sub:'1',username:'a',role:'user'}));
ok('alat form/diagnosa userscript diizinkan',sent.tools[0].functionDeclarations.length===3);
r=await call({mode:'agent',scope:'portal',contents:[U],tools:[{name:'usulkan_isi_form',description:'x'}]},jwt({sub:'1',username:'a',role:'user'}));
ok('alat form tidak tersedia di portal',!sent.tools||!sent.tools[0]||sent.tools[0].functionDeclarations.length===0);
reply=[{functionCall:{name:'admin_ringkasan',args:{}}}];
r=await call({mode:'agent',scope:'portal',contents:[U],tools:[{name:'admin_ringkasan',description:'x'}]},jwt({sub:'2',username:'u',role:'user'}));
ok('user biasa tidak bisa alat admin',r.out.calls.length===0&&!sent.tools);
r=await call({mode:'agent',scope:'portal',contents:[U],tools:[{name:'admin_ringkasan',description:'x'}]},jwt({sub:'3',username:'adm',role:'admin'}));
ok('admin bisa alat admin',r.out.calls[0]&&r.out.calls[0].name==='admin_ringkasan');
r=await call({mode:'agent',contents:[{role:'model',parts:[{text:'x'}]}]},jwt({sub:'4',username:'a',role:'user'}));
ok('pesan terakhir harus user',r.st===400);
r=await call({mode:'agent',contents:[U]},'bad');ok('tanpa JWT 401',r.st===401);
ok('sistem memuat pagar pengaman',/TIDAK membantu memalsukan/.test(sent.systemInstruction.parts[0].text));

reply=[{functionCall:{name:'admin_jalankan_autopilot',args:{}}}];
r=await call({mode:'agent',scope:'portal',contents:[U],tools:[{name:'admin_jalankan_autopilot',description:'x'}]},jwt({sub:'5',username:'u',role:'user'}));
ok('autopilot tidak untuk user biasa',r.out.calls.length===0);
r=await call({mode:'agent',scope:'portal',contents:[U],tools:[{name:'admin_jalankan_autopilot',description:'x'}]},jwt({sub:'6',username:'dev',role:'developer'}));
ok('autopilot untuk developer + usage',r.out.calls[0]&&r.out.usage&&r.out.usage.batas>0);
reply=[{text:'ok'}];
r=await call({mode:'agent',scope:'portal',contents:[{role:'user',parts:[{text:'baca'},{inlineData:{mimeType:'image/jpeg',data:'AAAA'}}]}]},jwt({sub:'7',username:'a',role:'user'}));
ok('gambar diterima',r.st===200&&sent.contents[0].parts[1].inlineData);
r=await call({mode:'agent',scope:'portal',contents:[{role:'user',parts:[{inlineData:{mimeType:'text/html',data:'AAAA'}}]}]},jwt({sub:'8',username:'a',role:'user'}));
ok('inlineData non-gambar ditolak',r.st===400);
r=await call({mode:'agent',scope:'portal',contents:[U],context:{memori:['suka kopi']}},jwt({sub:'9',username:'a',role:'user'}));
ok('memori masuk instruksi sebagai data',/suka kopi/.test(sent.systemInstruction.parts[0].text));

// ---- cache, ringkasan, streaming, kuota permanen ----
let gcalls=0;const base=globalThis.fetch;
globalThis.fetch=async(u,o)=>{if(String(u).includes('streamGenerateContent')){gcalls++;const enc=new TextEncoder();const chunks=['data: '+JSON.stringify({candidates:[{content:{parts:[{text:'Halo '}]}}]})+'\n','data: '+JSON.stringify({candidates:[{content:{parts:[{text:'dunia'}]}}]})+'\n'];let i=0;return{ok:true,status:200,body:{getReader:()=>({read:async()=>i<chunks.length?{done:false,value:enc.encode(chunks[i++])}:{done:true}})}}}
 if(String(u).includes('generateContent'))gcalls++;return base(u,o)};
reply=[{text:'jawaban cache'}];
r=await call({mode:'agent',scope:'portal',contents:[{role:'user',parts:[{text:'apa kabar?'}]}]},jwt({sub:'c1',username:'a',role:'user'}));
const before=gcalls;
r=await call({mode:'agent',scope:'portal',contents:[{role:'user',parts:[{text:'apa kabar?'}]}]},jwt({sub:'c1',username:'a',role:'user'}));
ok('cache: pertanyaan sama tidak memanggil model lagi',gcalls===before&&r.out.cached===true&&r.out.reply==='jawaban cache');
reply=[{text:'Ringkasan: SMPN 3 lewat gerbang belakang'}];
r=await call({mode:'summarize',contents:[{role:'user',parts:[{text:'SMPN 3 lewat gerbang belakang'}]},{role:'model',parts:[{text:'Oke'}]}]},jwt({sub:'c2',username:'a',role:'user'}));
ok('ringkasan percakapan',r.st===200&&/SMPN 3/.test(r.out.summary));
r=await call({mode:'summarize',contents:[]},jwt({sub:'c2',username:'a',role:'user'}));ok('ringkasan kosong 400',r.st===400);
const lines=[];let st2=0;const hdr={};
await h({method:'POST',headers:{authorization:'Bearer '+jwt({sub:'c3',username:'a',role:'user'})},body:{mode:'agent',scope:'portal',stream:true,contents:[{role:'user',parts:[{text:'tolong analisis panjang ya'}]}]}},{statusCode:0,setHeader(k,v){hdr[k]=v},status(c){st2=c;return this},json(o){lines.push(JSON.stringify(o));return this},write(x){lines.push(x.trim())},end(){}});
const objs=lines.map(x=>JSON.parse(x));
ok('streaming: potongan teks lalu done',objs[0].t==='Halo '&&objs[1].t==='dunia'&&objs[2].done&&objs[2].reply==='Halo dunia'&&/ndjson/.test(hdr['Content-Type']));
// kuota permanen via REST
process.env.SUPABASE_SERVICE_ROLE_KEY='srk';process.env.AI_DAILY_LIMIT='3';let store=0;
const b2=globalThis.fetch;
globalThis.fetch=async(u,o)=>{if(String(u).includes('/rest/v1/ai_usage')){if(!o||!o.method||o.method==='GET')return{ok:true,status:200,json:async()=>store?[{n:store}]:[]};store=JSON.parse(o.body).n;return{ok:true,status:201,json:async()=>({})}}return b2(u,o)};
reply=[{text:'x'}];
const tk=jwt({sub:'q1',username:'a',role:'user'});let last;
for(let i=0;i<4;i++)last=await call({mode:'agent',scope:'portal',contents:[{role:'user',parts:[{text:'tanya '+i}]}]},tk);
ok('kuota permanen: batas 3 lalu 429',last.st===429&&store===3);
delete process.env.SUPABASE_SERVICE_ROLE_KEY;delete process.env.AI_DAILY_LIMIT;
console.log(f?f+' gagal':'0 gagal');process.exit(f?1:0)
