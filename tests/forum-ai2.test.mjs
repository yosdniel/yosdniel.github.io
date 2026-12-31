import crypto from 'crypto';
import nodemailer from 'nodemailer';
process.env.SUPABASE_URL='http://sb.test';process.env.SUPABASE_SERVICE_ROLE_KEY='k';process.env.JWT_SECRET='test-secret-test-secret';
process.env.EMAIL_ID='a@b.c';process.env.EMAIL_PASS='x';
const mails=[];
nodemailer.createTransport=()=>({sendMail:async m=>{mails.push(m);return{messageId:'1',accepted:[m.to],rejected:[]}},close(){}});
// ---- fake PostgREST ----
const T={forum_tags:[],forum_discussions:[],forum_posts:[],forum_likes:[],forum_reactions:[],forum_follows:[],forum_notifications:[],forum_flags:[],forum_poll_votes:[],forum_groups:[],forum_user_groups:[],forum_user_follows:[],forum_user_state:[],user_badges:[],user_accounts:[],licenses:[],auth_attempts:[],auth_otps:[],auth_sessions:[],auth_activity:[],user_devices:[],releases:[],audit_log:[],ai_memory:[],autopilot_reports:[],ai_usage:[],ai_feedback:[],trials:[],qris_payments:[],transactions:[],packages:[],portion_history:[],backup_versions:[],referrals:[],referral_uses:[],backups:[],support_tickets:[],support_messages:[],support_presence:[],app_settings:[],canned_replies:[],promo_codes:[],client_errors:[],client_versions:[],release_hashes:[],short_links:[],link_clicks:[]};let seq=1;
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
T.forum_drafts=[];T.forum_attachments=[];
// ===== MindAI v2: mode tugas, pengetahuan publik, penerbitan postingan developer =====
const FA = await import('../api/_lib/forum.js');
const AI = await import('../api/_lib/forum-ai.js');
ok('deteksi ringkas',AI.detectMode('tolong ringkas diskusi ini').mode==='summary');
ok('deteksi terjemah dengan bahasa',JSON.stringify(AI.detectMode('terjemahkan ke bahasa jepang'))==='{"mode":"translate","lang":"Jepang"}');
ok('deteksi terjemah default',AI.detectMode('terjemahkan').lang==='Inggris');
ok('deteksi saran tag',AI.detectMode('sarankan tag yang cocok untuk ini').mode==='tags');
ok('deteksi usul judul',AI.detectMode('buatkan judul yang lebih menarik').mode==='title');
ok('deteksi periksa jawaban',AI.detectMode('tolong periksa jawaban saya').mode==='review');
ok('pertanyaan biasa tetap jawab',AI.detectMode('apa itu Device ID?').mode==='answer');
const calls=[];FA._aiFetch.impl=async(u,o)=>{calls.push(JSON.parse(o.body));return{ok:true,json:async()=>({candidates:[{content:{parts:[{text:'Jawaban uji'}]}}]})}};
process.env.GEMINI_API_KEY='uji';
await AI.askAI({title:'Uji',history:[{user:'andi',text:'isi'}],asker:'bela',question:'ringkas ya',mode:'summary',lang:'Inggris',tags:[]},FA._aiFetch.impl);
const sys=calls.at(-1).systemInstruction.parts[0].text, usr=calls.at(-1).contents[0].parts[0].text;
ok('prompt memuat pengetahuan portal',sys.includes('Layanan Saya')&&sys.includes('Mulai trial'));
ok('prompt memuat tugas ringkas',usr.includes('TUGAS (summary)'));
ok('pengetahuan userscript tidak membocorkan logika internal',!/Fake Camera|Jitter|jam sistem|fake camera/i.test(sys));
await AI.askAI({title:'Uji',history:[],asker:'bela',question:'saran tag',mode:'tags',lang:'Inggris',tags:['umum (Umum)','bantuan (Bantuan)']},FA._aiFetch.impl);
ok('mode tag memberi daftar tag',calls.at(-1).contents[0].parts[0].text.includes('umum (Umum), bantuan (Bantuan)'));
// alur balasan end-to-end: mode tag hanya boleh memakai tag yang tidak dibatasi
const dt=await F('forum_create',{title:'Butuh tag',content:'pertanyaan untuk dipilihkan tag',tags:['umum']},b);
const rp=await F('forum_reply',{discussion_id:dt.id,content:'@mindai saran tag untuk diskusi ini'},a);
await F('forum_ai_reply',{post_id:rp.post_id??rp.id},a);
ok('balasan tag ikut dikirim ke model',calls.at(-1).contents[0].parts[0].text.includes('umum (Umum)')&&!calls.at(-1).contents[0].parts[0].text.includes('staf (Staf)'));
ok('balasan AI tersimpan sebagai mindai',T.forum_posts.some(p=>p.username==='mindai'&&p.content==='Jawaban uji'));
// penerbitan postingan developer
const bad=await F('forum_ai_post',{title:'Uji publik',tag:'umum',content:'isi postingan resmi untuk uji'},a);
ok('anggota tidak bisa menerbitkan',bad.success===false);
ok('tag tidak dikenal ditolak',(await F('forum_ai_post',{title:'Uji publik',tag:'xyz',content:'isi postingan resmi untuk uji'},dv)).code==='VALIDATION');
const pubr=await F('forum_ai_post',{title:'Panduan uji',tag:'umum',content:'isi panduan resmi yang cukup panjang untuk uji'},dv);
ok('developer menerbitkan',pubr.success===true&&!!pubr.slug);
const shown=await F('forum_get',{id:pubr.id},a);
ok('postingan tampil sebagai mindai',shown.discussion?.username==='mindai'||shown.discussion?.user==='mindai');
ok('judul ganda ditolak',(await F('forum_ai_post',{title:'Panduan uji',tag:'umum',content:'isi panduan resmi yang cukup panjang untuk uji'},dv)).code==='DUPLICATE');
const lb=await F('forum_leaderboard',{period:'all'},a);
ok('postingan MindAI tidak masuk papan peringkat',!lb.rows.some(r=>r.username==='mindai'));
FA._aiFetch.impl=undefined;
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
