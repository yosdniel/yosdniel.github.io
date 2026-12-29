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
   const r={...b};if(!r.id&&t!=='user_devices'){r.id=['auth_otps','auth_sessions','licenses','user_accounts'].includes(t)?uuid():seq++}if(t==='forum_flags')r.status=r.status||'open';if(t==='forum_notifications')r.is_read=r.is_read??false;if(t==='forum_posts'||t==='forum_discussions'){r.is_hidden=r.is_hidden??false;r.is_approved=r.is_approved??true}if(!r.created_at)r.created_at=new Date().toISOString();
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
let r;
const mk=(username,role)=>{const id=uuid();T.user_accounts.push({id,username,email:username+'@x.id',role,email_verified:true,verified:false,created_at:'2026-11-01T00:00:00Z',device_ids:[],password_hash:'x'});return id};
const jwt=(await import('jsonwebtoken')).default;
const tk=id=>jwt.sign({sub:id,role:'user'},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'1h'});
const dvId=mk('boss','developer'),adId=mk('admin1','admin'),aId=mk('andi','user'),bId=mk('bela','user'),cId=mk('cita','user');
const [dv,ad,a,b,c]=[dvId,adId,aId,bId,cId].map(tk);
const F=(action,body,t)=>call('POST',{action,...body},t);
T.forum_tags.push({id:'umum',name:'Umum',color:'#6366f1',icon:'💬',position:1,restricted:false},{id:'staf',name:'Staf',color:'#f00',icon:'🛡️',position:2,restricted:true});
T.forum_groups.push({id:'member',name:'Anggota',perms:['discussion.start','discussion.reply','post.like','post.react','post.edit_own','post.flag','poll.vote'],built_in:true},{id:'moderator',name:'Moderator',perms:['discussion.start','discussion.reply','discussion.moderate','post.approve','flag.view','user.suspend','post.edit_own','post.like'],built_in:true});
T.forum_keys=[];T.forum_dm_threads=[];T.forum_dm_messages=[];
const S=crypto.webcrypto.subtle;const b64=u=>Buffer.from(u).toString('base64');
const gen=async()=>{const k=await S.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);return{k,pub:await S.exportKey('jwk',k.publicKey)}};
const shared=async(priv,pubJwk)=>{const p=await S.importKey('jwk',pubJwk,{name:'ECDH',namedCurve:'P-256'},false,[]);return S.deriveKey({name:'ECDH',public:p},priv,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])};
const enc=async(key,t)=>{const iv=crypto.webcrypto.getRandomValues(new Uint8Array(12));const c=await S.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(t));return{ciphertext:b64(c),iv:b64(iv)}};
const dec=async(key,m)=>new TextDecoder().decode(await S.decrypt({name:'AES-GCM',iv:Buffer.from(m.iv,'base64')},key,Buffer.from(m.ciphertext,'base64')));
const ka=await gen(),kb=await gen();
r=await F('dm_key_me',{});ok('dm tanpa login 401',r.status===401);
r=await F('dm_key_me',{},a);ok('belum punya kunci',r.success&&!r.has_key);
r=await F('dm_key_set',{public_key:{...ka.pub,d:'x'},enc_private:'x'.repeat(60)},a);ok('kunci publik berisi d ditolak',r.status===400);
r=await F('dm_key_set',{public_key:ka.pub,enc_private:'w'.repeat(120)},a);ok('simpan kunci a',r.success);
r=await F('dm_key_set',{public_key:ka.pub,enc_private:'w'.repeat(120)},a);ok('kunci ganda 409',r.status===409);
r=await F('dm_key_me',{},a);ok('ambil kunci sendiri',r.has_key&&r.enc_private.length===120);
r=await F('dm_send',{username:'bela',ciphertext:'AAAA',iv:'AAAAAAAAAAAAAAAA'},a);ok('penerima belum punya kunci 409',r.status===409&&r.code==='RECIPIENT_NO_KEY');
r=await F('dm_key_set',{public_key:kb.pub,enc_private:'w'.repeat(120)},b);ok('simpan kunci b',r.success);
r=await F('dm_key_get',{username:'bela'},a);ok('ambil kunci publik bela',r.success&&r.public_key.x===kb.pub.x);
r=await F('dm_send',{username:'andi',ciphertext:'AAAA',iv:'AAAAAAAAAAAAAAAA'},a);ok('kirim ke diri sendiri 400',r.status===400);
r=await F('dm_send',{username:'bela',ciphertext:'<script>',iv:'AAAAAAAAAAAAAAAA'},a);ok('ciphertext tak valid 400',r.status===400);
const kab=await shared(ka.k.privateKey,kb.pub),kba=await shared(kb.k.privateKey,ka.pub);
const PLAIN='Rahasia: kode 12345 untuk bela';const m1=await enc(kab,PLAIN);
r=await F('dm_send',{username:'bela',...m1},a);ok('kirim DM terenkripsi',r.success&&r.thread_id);const tid=r.thread_id;
ok('server tidak menyimpan plaintext',!JSON.stringify(T.forum_dm_messages).includes('Rahasia')&&!JSON.stringify(T.forum_dm_messages).includes('12345'));
r=await F('dm_unread',{},b);ok('bela punya 1 unread',r.unread===1);
r=await F('dm_threads',{},b);ok('daftar thread bela: andi + unread + kunci',r.threads.length===1&&r.threads[0].user==='andi'&&r.threads[0].unread===1&&r.threads[0].public_key.x===ka.pub.x);
r=await F('dm_messages',{thread_id:tid},c);ok('orang lain tak bisa baca thread 404',r.status===404);
r=await F('dm_messages',{thread_id:tid},b);ok('bela membaca pesan',r.success&&r.messages.length===1&&r.messages[0].mine===false);
ok('bela dapat mendekripsi',await dec(kba,r.messages[0])===PLAIN);
r=await F('dm_unread',{},b);ok('unread menjadi 0 setelah dibuka',r.unread===0);
r=await F('dm_messages',{thread_id:tid},a);ok('pengirim melihat read=true',r.messages[0].mine===true&&r.messages[0].read===true);
ok('pengirim dapat mendekripsi pesannya sendiri',await dec(kab,r.messages[0])===PLAIN);
const wrong=await shared((await gen()).k.privateKey,ka.pub);let bad=false;try{await dec(wrong,r.messages[0])}catch{bad=true}ok('kunci salah gagal mendekripsi',bad);
r=await F('dm_send',{username:'andi',...(await enc(kba,'balasan'))},b);ok('balasan masuk thread sama',r.success&&r.thread_id===tid&&T.forum_dm_threads.length===1);
r=await F('dm_send',{username:'bela',...(await enc(kab,'x'))},(T.forum_user_state.push({user_id:aId,suspended_until:new Date(Date.now()+864e5).toISOString()}),a));ok('akun suspend tak bisa DM',r.status===403);T.forum_user_state.length=0;
for(let i=0;i<20;i++)await F('dm_send',{username:'bela',...(await enc(kab,'s'+i))},a);
r=await F('dm_send',{username:'bela',...(await enc(kab,'lagi'))},a);ok('rate limit 429',r.status===429);
r=await F('dm_thread_delete',{thread_id:tid},c);ok('hapus thread orang lain 404',r.status===404);
r=await F('dm_thread_delete',{thread_id:tid},b);ok('hapus thread',r.success&&T.forum_dm_messages.length===0);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
