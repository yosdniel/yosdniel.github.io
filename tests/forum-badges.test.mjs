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
// ===== Badge forum: terpisah dari badge portal, dikelola admin/developer =====
T.user_badges.push({user_id:aId,badge_id:'early',source:'manual',revoked:false});
const prof=async()=>(await F('forum_user',{username:'andi'},b)).user.badges;
ok('badge portal tidak tampil di profil forum',(await prof()).length===0);
ok('anggota tidak boleh membuat badge',(await F('forum_badge_save',{name:'Curang'},a)).success===false);
const s=await F('forum_badge_save',{name:'Penolong',icon:'🤝',desc:'Sering membantu',rarity:'rare'},ad);
ok('admin membuat badge',s.success===true&&!!s.badge.id);
ok('nama ganda ditolak',(await F('forum_badge_save',{name:'penolong'},ad)).code==='DUPLICATE');
const id=s.badge.id;
ok('anggota tidak boleh memberi badge',(await F('forum_badge_give',{username:'andi',badge_id:id},a)).success===false);
ok('tamu ditolak',(await F('forum_badge_catalog',{})).success===false);
const g=await F('forum_badge_give',{username:'ANDI',badge_id:id,note:'bagus'},ad);
ok('admin memberi badge',g.success===true);
await F('forum_badge_give',{username:'andi',badge_id:id},dv);
const p=await prof();
ok('badge tampil sekali di profil',p.length===1&&p[0].name==='Penolong'&&p[0].icon==='🤝');
ok('badge tidak bocor ke pengguna lain',(await F('forum_user',{username:'bela'},a)).user.badges.length===0);
ok('badge portal tidak berubah',T.user_badges.length===1);
ok('admin mengedit badge',(await F('forum_badge_save',{id,name:'Penolong Utama',rarity:'epic'},ad)).success===true&&(await prof())[0].name==='Penolong Utama');
ok('pengguna tidak dikenal',(await F('forum_badge_give',{username:'tidakada',badge_id:id},ad)).code==='USER_NOT_FOUND');
ok('admin mencabut badge',(await F('forum_badge_take',{username:'andi',badge_id:id},ad)).success===true&&(await prof()).length===0);
await F('forum_badge_give',{username:'andi',badge_id:id},ad);
ok('hapus badge menghilangkannya dari profil',(await F('forum_badge_delete',{id},ad)).success===true&&(await prof()).length===0);
ok('aksi badge masuk jejak audit',(await F('forum_audit',{},dv)).entries.some(e=>e.action==='badge_give'));
// ===== Quest: badge otomatis =====
await F('forum_settings_set',{settings:{approve_first_posts:0,post_cooldown_sec:0,post_rate_per_min:0}},dv);
const names=async(who='andi')=>(await F('forum_user',{username:who},b)).user.badges.map(x=>x.name).sort();
const q=async(name,metric,min)=>F('forum_badge_save',{name,quest:{metric,min}},ad);
ok('syarat tidak dikenal ditolak',(await q('X1','uang',1)).success===false);
ok('target nol ditolak',(await q('X2','posts',0)).success===false);
ok('target pecahan ditolak',(await q('X3','posts',1.5)).success===false);
const qp=await q('Dua Post','posts',2),ql=await q('Disukai','likes',1),qb=await q('Solver','best',1),qd=await q('Pembuka','discussions',1),qa=await q('Lama','age_days',100000);
ok('badge quest tersimpan',qp.success&&qp.badge.quest.metric==='posts'&&qp.badge.quest.min===2);
ok('belum tercapai belum diberikan',(await names()).length===0);
const d=await F('forum_create',{title:'Quest satu',content:'isi diskusi untuk quest',tags:['umum']},a);
ok('diskusi pertama memberi badge diskusi saja',JSON.stringify(await names())==='["Pembuka"]');
const r=await F('forum_reply',{discussion_id:d.id,content:'balasan kedua dari andi'},a);
ok('post kedua memberi badge post',(await names()).includes('Dua Post'));
const first=T.forum_posts.find(x=>x.discussion_id===d.id&&x.number===1),second=T.forum_posts.find(x=>x.discussion_id===d.id&&x.number===2);
T.forum_likes.push({post_id:first.id,user_id:aId});
ok('suka diri sendiri tidak dihitung',!(await names()).includes('Disukai'));
T.forum_likes.push({post_id:first.id,user_id:bId});
ok('suka orang lain dihitung',(await names()).includes('Disukai'));
second.is_best=true;
ok('jawaban terbaik di diskusi sendiri tidak dihitung',!(await names()).includes('Solver'));
const d2=await F('forum_create',{title:'Quest dua',content:'pertanyaan dari bela',tags:['umum']},b);
await F('forum_reply',{discussion_id:d2.id,content:'jawaban dari andi untuk bela'},a);
T.forum_posts.find(x=>x.discussion_id===d2.id&&x.number===2).is_best=true;
ok('jawaban terbaik di diskusi orang lain dihitung',(await names()).includes('Solver'));
ok('target belum tercapai tidak diberikan',!(await names()).includes('Lama'));
const pa=(await F('forum_user',{username:'andi'},b)).user.badges;
ok('ditandai otomatis dan tidak ganda',pa.every(x=>x.auto)&&new Set(pa.map(x=>x.id)).size===pa.length);
T.forum_likes.length=0;
ok('badge tetap melekat setelah syarat turun',(await names()).includes('Disukai'));
ok('cabut badge quest',(await F('forum_badge_take',{username:'andi',badge_id:qp.badge.id},ad)).success===true);
ok('yang dicabut tidak diberikan lagi',!(await names()).includes('Dua Post'));
ok('cabut dua kali ditolak',(await F('forum_badge_take',{username:'andi',badge_id:qp.badge.id},ad)).success===false);
await F('forum_badge_give',{username:'andi',badge_id:qp.badge.id},ad);
ok('bisa diberikan lagi manual',(await names()).includes('Dua Post'));
const man=await F('forum_badge_save',{name:'Khusus'},ad);
await F('forum_badge_give',{username:'andi',badge_id:man.badge.id},ad);
ok('badge manual tetap jalan berdampingan',(await names()).includes('Khusus'));
ok('edit tanpa field quest mempertahankan quest',(await F('forum_badge_save',{id:qd.badge.id,name:'Pembuka'},ad)).badge.quest.metric==='discussions');
ok('quest bisa dihapus jadi manual',(await F('forum_badge_save',{id:qd.badge.id,name:'Pembuka',quest:null},ad)).badge.quest===null);
ok('katalog admin mengevaluasi quest',(await F('forum_badge_user',{username:'bela'},ad)).badges.some(x=>x.name==='Pembuka')===false&&(await F('forum_badge_user',{username:'bela'},ad)).badges.length===0);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
