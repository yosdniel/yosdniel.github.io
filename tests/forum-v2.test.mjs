import crypto from 'crypto';
import nodemailer from 'nodemailer';
process.env.SUPABASE_URL='http://sb.test';process.env.SUPABASE_SERVICE_ROLE_KEY='k';process.env.JWT_SECRET='test-secret-test-secret';
process.env.EMAIL_ID='a@b.c';process.env.EMAIL_PASS='x';
const mails=[];
nodemailer.createTransport=()=>({sendMail:async m=>{mails.push(m);return{messageId:'1',accepted:[m.to],rejected:[]}},close(){}});
// ---- fake PostgREST ----
const T={forum_tags:[],forum_discussions:[],forum_posts:[],forum_likes:[],forum_reactions:[],forum_follows:[],forum_notifications:[],forum_flags:[],forum_poll_votes:[],forum_groups:[],forum_user_groups:[],forum_user_state:[],user_badges:[],user_accounts:[],licenses:[],auth_attempts:[],auth_otps:[],auth_sessions:[],auth_activity:[],user_devices:[],releases:[],audit_log:[],ai_memory:[],autopilot_reports:[],ai_usage:[],ai_feedback:[],trials:[],qris_payments:[],transactions:[],packages:[],portion_history:[],backup_versions:[],referrals:[],referral_uses:[],backups:[],support_tickets:[],support_messages:[],support_presence:[],app_settings:[],canned_replies:[],promo_codes:[],client_errors:[],client_versions:[],release_hashes:[],short_links:[],link_clicks:[]};let seq=1;
const uuid=()=>crypto.randomUUID();
let oc='';const parse=(url)=>{oc='';const u=new URL(url);const t=u.pathname.split('/').pop();const f=[];let order,limit,sel='*',off=0;
 for(const [k,v] of u.searchParams){if(k==='select')sel=v;else if(k==='order')order=v;else if(k==='limit')limit=+v;else if(k==='offset')off=+v;else if(k==='or'){f.push(['__or','or',v])}else if(k==='order'){order=v}else if(k==='on_conflict'){oc=v}else{const i=v.indexOf('.');f.push([k,v.slice(0,i),v.slice(i+1)])}}return{t,f,order,limit,sel,off}};
const match=(r,[k,op,v])=>{const x=op==='or'?null:r[k];switch(op){case'eq':return String(x)===v;case'neq':return String(x)!==v;case'is':return v==='null'?x==null:x!=null;case'ilike':{const pat=String(v).toLowerCase().replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/%/g,'.*');return new RegExp('^'+pat+'$').test(String(x).toLowerCase())}case'gt':return x>v;case'gte':return x>=v;case'cs':return Array.isArray(x)&&v.replace(/^\{|\}$/g,'').split(',').every(s=>x.includes(s.replace(/"/g,'')));case'lt':return x<v;case'or':return v.replace(/^\(|\)$/g,'').split(',').some(c=>{const[k2,o2,...v2]=c.split('.');return match(r,[k2,o2,v2.join('.')])});case'in':return v.replace(/^\(|\)$/g,'').split(',').map(s=>s.replace(/"/g,'')).includes(String(x));default:return true}};
globalThis.fetch=async(url,o={})=>{url=String(url);if(!url.startsWith('http://sb.test'))throw new Error('net '+url);
 const {t,f,order,limit,off}=parse(url);const tab=T[t];const m=o.method||'GET';const HH=new Headers(o.headers||{});const pref=HH.get('prefer')||'';
 const R=(data,code=200,extra={})=>new Response(JSON.stringify(data),{status:code,headers:{'content-type':'application/json',...extra}});
 if(!tab)return R({code:'42P01',message:'relation does not exist'},404);
 let rows=tab.filter(r=>f.every(x=>match(r,x)));
 if(m==='GET'||m==='HEAD'){if(order){const keys=order.split(',').map(o=>o.split('.'));rows=[...rows].sort((a,b)=>{for(const[c,d]of keys){if(a[c]===b[c])continue;return (a[c]>b[c]?1:-1)*(d==='desc'?-1:1)}return 0})}
  const total=rows.length;rows=rows.slice(off||0);if(limit)rows=rows.slice(0,limit);
  const h={'content-range':`0-${Math.max(total-1,0)}/${total}`};
  if(m==='HEAD')return new Response(null,{status:200,headers:h});
  const single=(HH.get('accept')||'').includes('vnd.pgrst.object');
  return R(single?(rows[0]??null):rows,single&&!rows.length?406:200,h)}
 const body=o.body?JSON.parse(o.body):null;
 if(m==='POST'){const arr=Array.isArray(body)?body:[body];const out=[];for(const b of arr){
   if(pref.includes('merge-duplicates')){const cols=oc?oc.split(','):['user_id','device_id'];const ex=tab.find(r=>cols.every(c=>String(r[c])===String(b[c])));if(ex){Object.assign(ex,b);out.push(ex);continue}}
   const r={...b};if(!r.id&&t!=='user_devices'){r.id=['auth_otps','auth_sessions','licenses','user_accounts'].includes(t)?uuid():seq++}if(t==='forum_flags')r.status=r.status||'open';if(t==='forum_posts'){r.ai_done=r.ai_done??false;r.is_pinned=r.is_pinned??false;r.is_ai=r.is_ai??false}if(t==='forum_notifications')r.is_read=r.is_read??false;if(t==='forum_posts'||t==='forum_discussions'){r.is_hidden=r.is_hidden??false;r.is_approved=r.is_approved??true}if(!r.created_at)r.created_at=new Date().toISOString();
   if(t==='user_accounts'){r.device_ids=r.device_ids||[];r.device_id=r.device_id||null}if(t==='auth_otps'){r.attempts=r.attempts||0;r.consumed_at=r.consumed_at||null}if(t==='auth_sessions'){r.revoked_at=null;r.last_used_at=r.created_at}
   tab.push(r);out.push(r)}
  return R(pref.includes('return=representation')?((HH.get('accept')||'').includes('vnd.pgrst.object')?out[0]:out):null,201)}
 if(m==='PATCH'){rows.forEach(r=>Object.assign(r,body));return R(pref.includes('return=representation')?rows:null,200)}
 if(m==='DELETE'){for(const r of rows)tab.splice(tab.indexOf(r),1);return new Response(null,{status:204})}
 return R(null,200)};
const {default:h}=await import('../api/config.js');
let ip=1;const call=async(method,body,tok,q={},origin,xh)=>{let out;const hd={'x-forwarded-for':'9.9.9.'+ip,...(xh||{})};if(tok)hd.authorization='Bearer '+tok;if(origin)hd.origin=origin;const heads={};
 const res={s:200,setHeader(k,v){heads[k]=v},status(c){this.s=c;return this},json(d){out={status:this.s,heads,...d};return this},end(){out={status:this.s,heads}}};
 await h({method,query:q,body,headers:hd},res);return out};
const R=[];const ok=(n,c)=>R.push((c?'PASS ':'FAIL ')+n);
const lastCode=()=>mails.at(-1).text.match(/\b(\d{6})\b/)[1];
const SALT='MINDSTUDIO2026',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const mk=(username,role)=>{const id=uuid();T.user_accounts.push({id,username,email:username+'@x.id',role,email_verified:true,verified:false,created_at:'2026-11-01T00:00:00Z',device_ids:[],password_hash:'x'});return id};
const jwt=(await import('jsonwebtoken')).default;
const tk=id=>jwt.sign({sub:id,role:'user'},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'1h'});
const dvId=mk('boss','developer'),adId=mk('admin1','admin'),aId=mk('andi','user'),bId=mk('bela','user'),cId=mk('cita','user');
const [dv,ad,a,b,c]=[dvId,adId,aId,bId,cId].map(tk);
const F=(action,body,t)=>call('POST',{action,...body},t);
T.forum_tags.push({id:'umum',name:'Umum',color:'#6366f1',icon:'💬',position:1,restricted:false},{id:'staf',name:'Staf',color:'#f00',icon:'🛡️',position:2,restricted:true});
T.forum_groups.push({id:'member',name:'Anggota',perms:['discussion.start','discussion.reply','post.like','post.react','post.edit_own','post.flag','poll.vote'],built_in:true},{id:'moderator',name:'Moderator',perms:['discussion.start','discussion.reply','discussion.moderate','post.approve','flag.view','user.suspend','post.edit_own','post.like'],built_in:true});
T.forum_keys=[];T.forum_dm_threads=[];T.forum_dm_messages=[];T.forum_blocks=[];
const FA=await import('../api/_lib/forum.js');
await F('forum_settings_set',{settings:{approve_first_posts:0,post_cooldown_sec:0,post_rate_per_min:0}},dv);
// ===== AI =====
process.env.GEMINI_API_KEY='k';let aiCalls=[];
FA._aiFetch.impl=async(url,opt)=>{if(!/generateContent/.test(url))return{ok:false,status:500,json:async()=>({})};const b=JSON.parse(opt.body);aiCalls.push(b);return{ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Halo! Ini jawaban MindAI untuk konteks Anda.'}]}}]})}};
let r=await F('forum_create',{title:'Bagaimana cara tautkan perangkat?',content:'Halo @mindai, bagaimana caranya menautkan perangkat?',tags:['umum']},a);
const did=r.id;
const ar=await F('forum_ai_reply',{post_id:(await F('forum_get',{id:did})).posts[0].id},a);
ok('diskusi dengan @mindai: balasan AI via forum_ai_reply',r.success&&r.ai==='pending'&&ar.ai==='ok');
let g=await F('forum_get',{id:did});
ok('balasan AI muncul sebagai post #2 oleh mindai',g.posts.length===2&&g.posts[1].user==='mindai'&&g.posts[1].ai===true&&g.users.mindai.ai===true);
ok('konteks diskusi dikirim ke model',JSON.stringify(aiCalls[0]).includes('menautkan perangkat')&&JSON.stringify(aiCalls[0]).includes('Bagaimana cara tautkan'));
ok('prompt berisi aturan anti-injeksi',JSON.stringify(aiCalls[0].systemInstruction).includes('DATA dari pengguna'));
r=await F('forum_notifs',{},a);ok('penanya dapat notifikasi dari mindai',r.notifications.some(n=>n.from==='mindai'));
r=await F('forum_reply',{discussion_id:did,content:'Lanjut @mindai, apa langkah setelahnya?'},b);ok('balasan dengan @mindai di reply (pending)',r.ai==='pending');
await F('forum_ai_reply',{post_id:r.post_id},b);
g=await F('forum_get',{id:did});ok('ada 4 post, AI melihat riwayat',g.posts.length===4&&aiCalls[1].contents[0].parts[0].text.includes('menautkan perangkat'));
r=await F('forum_reply',{discussion_id:did,content:'tanpa menyebut ai'},b);ok('tanpa mention tidak memanggil AI',r.ai===null&&aiCalls.length===2);
FA._aiFetch.impl=async()=>({ok:false});r=await F('forum_reply',{discussion_id:did,content:'@mindai tolong'},b);ok('posting tetap sukses saat AI gagal',r.success&&r.ai==='pending');const ur=await F('forum_ai_reply',{post_id:r.post_id},b);ok('AI gagal: status unavailable, post tetap ada',ur.ai==='unavailable'&&(await F('forum_get',{id:did})).posts.some(p=>p.id===r.post_id));
FA._aiFetch.impl=async(u,o)=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'x'}]}}]})});
r=await F('forum_user',{username:'mindai'});ok('profil @mindai virtual',r.success&&r.user.ai===true&&r.user.groups[0].name==='AI Assistant'&&r.stats.posts>=2);
ok('mindai tidak bisa disuspend/di-mute sebagai akun',(await F('forum_mute',{username:'mindai',minutes:5},ad)).status===404);
// ===== BLOKIR =====
r=await F('forum_create',{title:'Topik milik Bela',content:'isi bela',tags:['umum']},b);const bd=r.id;
await F('forum_reply',{discussion_id:bd,content:'balasan andi'},a);
r=await F('forum_block',{username:'bela'},a);ok('andi blokir bela',r.success&&r.blocked);
r=await F('forum_blocks',{},a);ok('daftar blokir',r.blocks.length===1&&r.blocks[0].username==='bela');
r=await F('forum_list',{},a);ok('diskusi bela disembunyikan dari andi',!r.discussions.some(d=>d.user==='bela'));
r=await F('forum_list',{},c);ok('cita masih melihat diskusi bela',r.discussions.some(d=>d.user==='bela'));
g=await F('forum_get',{id:did},a);ok('post bela dikosongkan untuk andi (blocked)',g.posts.filter(p=>p.user==='bela').every(p=>p.blocked&&p.content===null));
g=await F('forum_get',{id:did},c);ok('post bela terlihat untuk cita',g.posts.filter(p=>p.user==='bela').every(p=>!p.blocked&&p.content));
const before=(await F('forum_notifs',{},a)).notifications.length;
await F('forum_reply',{discussion_id:did,content:'halo @andi apa kabar'},b);
r=await F('forum_notifs',{},a);ok('mention dari pengguna yang diblokir tidak memberi notifikasi',r.notifications.length===before);

r=await F('forum_block',{username:'andi'},(aId,a));
r=await F('forum_block',{username:'bela',on:false},a);ok('buka blokir',r.success&&!r.blocked);
r=await F('forum_block',{username:'tidakada'},a);ok('blokir user tak ada 404',r.status===404);
r=await F('forum_block',{username:'bela'},a);
// DM blokir
T.forum_keys.push({user_id:String(aId),public_key:{kty:'EC',crv:'P-256',x:'a',y:'b'},enc_private:'x'.repeat(60)},{user_id:String(bId),public_key:{kty:'EC',crv:'P-256',x:'c',y:'d'},enc_private:'x'.repeat(60)});
r=await F('dm_send',{username:'bela',ciphertext:'AAAA',iv:'AAAAAAAAAAAAAAAA'},a);ok('DM: pemblokir tak bisa kirim ke yang diblokir',r.status===403&&r.code==='BLOCKED');
r=await F('dm_send',{username:'andi',ciphertext:'AAAA',iv:'AAAAAAAAAAAAAAAA'},b);ok('DM: yang diblokir tak bisa kirim ke pemblokir',r.status===403&&r.code==='BLOCKED');
await F('forum_block',{username:'bela',on:false},a);
r=await F('dm_send',{username:'bela',ciphertext:'AAAA',iv:'AAAAAAAAAAAAAAAA'},a);ok('DM: setelah dibuka blokir bisa kirim',r.success);
await F('forum_block',{username:'bela'},a);
r=await F('dm_messages',{thread_id:T.forum_dm_threads[0].id},a);ok('dm_messages menandai blocked_by_me',r.blocked_by_me===true);
r=await F('dm_threads',{},a);ok('dm_threads menandai blocked',r.threads[0].blocked===true);
await F('forum_block',{username:'bela',on:false},a);
// ===== PIN POST =====
g=await F('forum_get',{id:did});const pid=g.posts[1].id;
r=await F('forum_pin_post',{post_id:pid},c);ok('pin oleh orang lain ditolak',r.status===403);
r=await F('forum_pin_post',{post_id:pid},a);ok('pembuat diskusi bisa pin',r.success&&r.pinned);
g=await F('forum_get',{id:did});ok('pinned muncul di diskusi + flag di post',g.pinned.length===1&&g.pinned[0].id===pid&&g.posts[1].pinned===true);
r=await F('forum_pin_post',{post_id:g.posts[2].id},ad);await F('forum_pin_post',{post_id:g.posts[3].id},ad);
r=await F('forum_pin_post',{post_id:g.posts[0].id},ad);ok('maks 3 pin per diskusi',r.status===400&&r.code==='LIMIT');
r=await F('forum_pin_post',{post_id:pid,on:false},ad);ok('moderator bisa unpin',r.success&&!r.pinned);
// ===== MUTE =====
r=await F('forum_mute',{username:'bela',minutes:30,scope:'replies',reason:'spam'},c);ok('anggota biasa tak bisa mute',r.status===403);
r=await F('forum_mute',{username:'bela',minutes:30,scope:'replies',reason:'spam'},ad);ok('moderator mute bela (balasan)',r.success&&r.scope==='replies');
r=await F('forum_reply',{discussion_id:did,content:'coba balas'},b);ok('bela tak bisa membalas (MUTED)',r.status===403&&r.code==='MUTED'&&/tidak bisa membalas/.test(r.message));
r=await F('forum_create',{title:'Masih bisa buat topik',content:'isi topik',tags:['umum']},b);ok('scope replies: masih boleh buat topik',r.success);
r=await F('forum_home',{},b);ok('home memuat info muted untuk bela',r.me.muted&&r.me.muted.scope==='replies');
r=await F('forum_mute',{username:'bela',minutes:30,scope:'topics'},ad);
r=await F('forum_create',{title:'Tak boleh buat topik',content:'isi topik',tags:['umum']},b);ok('scope topics: tak bisa buat topik',r.status===403&&r.code==='MUTED');
r=await F('forum_reply',{discussion_id:did,content:'boleh balas sekarang'},b);ok('scope topics: boleh balas',r.success);
r=await F('forum_mute',{username:'admin1',minutes:5},dv);ok('admin tak bisa di-mute',r.status===403);
r=await F('forum_mute',{username:'bela',minutes:0},ad);r=await F('forum_create',{title:'Unmute berhasil',content:'isi topik',tags:['umum']},b);ok('unmute memulihkan',r.success);
// ===== PROFIL =====
r=await F('forum_profile_set',{bio:'Halo dunia',website:'https://contoh.id',location:'Jakarta',cover:'#112233'},a);ok('profil: simpan website/lokasi/cover',r.success);
r=await F('forum_profile_set',{website:'javascript:alert(1)'},a);ok('profil: website berbahaya ditolak',r.status===400);
r=await F('forum_profile_set',{cover:'red'},a);ok('profil: cover tak valid ditolak',r.status===400);
r=await F('forum_profile_pin',{discussion_id:did},a);ok('pin diskusi di profil',r.success&&r.pins.length===1);
r=await F('forum_profile_pin',{discussion_id:bd},a);ok('tak bisa pin diskusi orang lain',r.status===404);
r=await F('forum_user',{username:'andi'},c);ok('profil: heatmap, level, pinned, website',r.success&&r.level.n>=1&&Object.keys(r.heat).length>=1&&r.pinned.length===1&&r.user.website==='https://contoh.id'&&r.user.cover==='#112233'&&r.user.bio==='Halo dunia');
r=await F('forum_profile_pin',{discussion_id:did,on:false},a);ok('lepas pin profil',r.success&&r.pins.length===0);
r=await F('forum_block',{username:'cita'},a);r=await F('forum_user',{username:'cita'},a);ok('profil menunjukkan status blocked',r.blocked===true);
// ===== v3: balasan AI async + reply_to =====
FA._aiFetch.impl=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Jawaban async'}]}}]})});
r=await F('forum_create',{title:'Async mindai',content:'Halo @mindai tolong',tags:['umum']},a);
ok('posting @mindai tak lagi menjawab inline (pending)',r.success&&r.ai==='pending');
const apid=(await F('forum_get',{id:r.id})).posts[0].id;
r=await F('forum_ai_reply',{post_id:apid},b);ok('penulis lain tak bisa memicu',r.status===404);
r=await F('forum_ai_reply',{post_id:apid},a);ok('forum_ai_reply menjawab',r.success&&r.ai==='ok');
let cntAI=(await F('forum_get',{id:T.forum_discussions[T.forum_discussions.length-1].id})).posts.filter(p=>p.ai).length;ok('tepat satu balasan AI tersimpan',cntAI===1);
r=await F('forum_ai_reply',{post_id:apid},a);ok('pemicu kedua ditolak (already)',r.success&&r.ai==='already');
const gAI=await F('forum_get',{id:r.id ?? 0});
// reply_to
const tid=(await F('forum_get',{id:did})).posts[1].id;
r=await F('forum_reply',{discussion_id:did,content:'membalas mindai',reply_to:tid},c);ok('reply_to valid diterima',r.success);
const rp=r.post_id;
g=await F('forum_get',{id:did});const rep=g.posts.find(p=>p.id===rp);
ok('post membawa chip reply_to',rep&&rep.reply_to&&rep.reply_to.user==='mindai');
r=await F('forum_reply',{discussion_id:did,content:'diskusi lain',reply_to:999999},c);ok('reply_to tak ada ditolak',r.status===400);
r=await F('forum_reply',{discussion_id:bd,content:'lintas diskusi',reply_to:tid},c);ok('reply_to lintas diskusi ditolak',r.status===400);
r=await F('forum_block',{username:'andi'},c);
const andiPost=(await F('forum_get',{id:did})).posts[0].id;
r=await F('forum_reply',{discussion_id:did,content:'ke andi',reply_to:andiPost},c);ok('tak bisa membalas post yang diblokir',r.status===403);
await F('forum_block',{username:'andi',on:false},c);
r=await F('forum_reply',{discussion_id:did,content:'tanpa reply'},c);ok('komentar biasa tanpa reply_to tetap bisa',r.success);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
