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
r=await F('forum_home',{});ok('home publik: tag terlihat (restricted disembunyikan)',r.success&&r.tags.length===1&&r.tags[0].id==='umum'&&r.me===null);
r=await F('forum_create',{title:'Halo',content:'isi',tags:['umum']});ok('buat diskusi tanpa login 401',r.status===401);
r=await F('forum_create',{title:'Halo forum',content:'Selamat datang @bela',tags:['umum']},a);ok('buat diskusi ok',r.success&&r.id&&r.approved);const did=r.id;
r=await F('forum_create',{title:'Rahasia',content:'x y z',tags:['staf']},a);ok('tag restricted ditolak untuk anggota',r.status===403);
r=await F('forum_create',{title:'ab',content:'xyz',tags:['umum']},a);ok('judul pendek 400',r.status===400);
r=await F('forum_create',{title:'Kedua cepat',content:'xyz',tags:['umum']},a);ok('cooldown posting 429',r.status===429);
T.forum_posts.forEach(p=>p.created_at='2026-01-01T00:00:00Z');
r=await F('forum_notifs',{},b);ok('mention memberi notifikasi',r.success&&r.notifications.some(n=>n.type==='mention'&&n.from==='andi')&&r.unread===1);
r=await F('forum_reply',{discussion_id:did,content:'Terima kasih!'},b);ok('balas ok nomor 2',r.success&&r.number===2);
r=await F('forum_notifs',{},a);ok('penulis dapat notifikasi balasan',r.notifications.some(n=>n.type==='reply'&&n.from==='bela'));
T.forum_posts.forEach(p=>p.created_at='2026-01-01T00:00:00Z');
r=await F('forum_list',{});ok('daftar diskusi: 1 item + jumlah balasan',r.success&&r.discussions.length===1&&r.discussions[0].replies===1&&r.discussions[0].last_user==='bela');
r=await F('forum_list',{tag:'umum',sort:'top'});ok('filter tag',r.discussions.length===1);
r=await F('forum_list',{tag:'staf'});ok('tag restricted kosong untuk tamu',r.discussions.length===0);
r=await F('forum_get',{id:did},c);ok('detail diskusi: 2 post + penulis',r.success&&r.posts.length===2&&r.users.andi&&r.total===2);
r=await F('forum_like',{post_id:T.forum_posts[1].id},c);ok('suka post',r.success);r=await F('forum_get',{id:did},c);ok('jumlah suka + liked',r.posts[1].likes===1&&r.posts[1].liked===true);
r=await F('forum_react',{post_id:T.forum_posts[0].id,emoji:'🎉'},c);ok('reaksi emoji',r.success);r=await F('forum_react',{post_id:T.forum_posts[0].id,emoji:'💩'},c);ok('reaksi tak dikenal 400',r.status===400);
r=await F('forum_get',{id:did},c);ok('reaksi terhitung',r.posts[0].reactions['🎉']===1&&r.posts[0].my_reaction==='🎉');
r=await F('forum_edit_post',{post_id:T.forum_posts[1].id,content:'diubah'},c);ok('edit post orang lain 403',r.status===403);
r=await F('forum_edit_post',{post_id:T.forum_posts[1].id,content:'diubah bela'},b);ok('edit post sendiri',r.success&&T.forum_posts[1].edited_by==='bela');
r=await F('forum_follow',{discussion_id:did,state:'ignore'},c);ok('abaikan diskusi',r.state==='ignore');r=await F('forum_list',{},c);ok('diskusi diabaikan hilang dari daftar',r.discussions.length===0);r=await F('forum_follow',{discussion_id:did,state:'none'},c);
r=await F('forum_flag',{post_id:T.forum_posts[1].id,reason:'spam'},c);ok('laporkan post',r.success);r=await F('forum_flag',{post_id:T.forum_posts[1].id,reason:'spam'},c);ok('laporan ganda 409',r.status===409);
r=await F('forum_flags',{},c);ok('flags: anggota 403',r.status===403);r=await F('forum_flags',{},ad);ok('flags: admin melihat laporan',r.success&&r.flags.length===1&&r.flags[0].post.user==='bela');
r=await F('forum_flag_resolve',{id:r.flags[0].id,resolution:'hide'},ad);ok('laporan ditangani + post disembunyikan',r.success&&T.forum_posts[1].is_hidden===true&&T.forum_discussions[0].comment_count===0);
r=await F('forum_get',{id:did},c);ok('post tersembunyi tak tampil kontennya untuk anggota',r.posts[1].hidden===true&&r.posts[1].content===null);
r=await F('forum_get',{id:did},ad);ok('moderator tetap melihat kontennya',r.posts[1].content==='diubah bela');
r=await F('forum_mod',{discussion_id:did,op:'sticky'},c);ok('sticky: anggota 403',r.status===403);
r=await F('forum_mod',{discussion_id:did,op:'lock'},ad);ok('kunci diskusi',r.success&&T.forum_discussions[0].is_locked);
T.forum_posts.forEach(p=>p.created_at='2026-01-01T00:00:00Z');
r=await F('forum_reply',{discussion_id:did,content:'tes'},c);ok('balas diskusi terkunci 403',r.status===403&&r.code==='LOCKED');
r=await F('forum_reply',{discussion_id:did,content:'tes mod'},ad);ok('moderator boleh balas diskusi terkunci',r.success);
r=await F('forum_mod',{discussion_id:did,op:'unlock'},ad);r=await F('forum_mod',{discussion_id:did,op:'rename',title:'Judul Baru Forum'},ad);ok('ganti judul',r.success&&T.forum_discussions[0].slug==='judul-baru-forum');
r=await F('forum_search',{q:'Baru'});ok('cari judul',r.success&&r.discussions.length===1);r=await F('forum_search',{q:'x'});ok('cari terlalu pendek 400',r.status===400);
r=await F('forum_user',{username:'andi'});ok('profil: statistik',r.success&&r.stats.discussions===1&&r.stats.posts>=1&&r.user.username==='andi');
r=await F('forum_profile_set',{bio:'Halo dunia'},a);r=await F('forum_user',{username:'andi'});ok('bio tersimpan',r.user.bio==='Halo dunia');
r=await F('forum_members',{});ok('daftar anggota',r.success&&r.members.length>=5);
r=await F('forum_suspend',{username:'cita',days:3,reason:'spam'},c);ok('suspend: anggota 403',r.status===403);
r=await F('forum_suspend',{username:'boss',days:3},ad);ok('developer tak bisa disuspend',r.status===403);
r=await F('forum_suspend',{username:'cita',days:3,reason:'spam'},ad);ok('suspend anggota',r.success);
r=await F('forum_reply',{discussion_id:did,content:'halo'},c);ok('akun suspend tak bisa posting',r.status===403&&r.code==='SUSPENDED');
r=await F('forum_suspend',{username:'cita',days:0},ad);ok('cabut suspend',r.success);
r=await F('forum_create',{title:'Dengan polling',content:'pilih salah satu',tags:['umum'],poll:{question:'Warna favorit?',options:['Merah','Biru'],multi:false}},b);ok('diskusi dengan polling',r.success);const pd=r.id;
r=await F('forum_vote',{discussion_id:pd,option_ids:['o2']},c);ok('beri suara',r.success&&r.mine[0]==='o2');r=await F('forum_get',{id:pd},c);ok('hasil polling',r.poll.votes.o2===1&&r.poll.voters===1&&r.poll.mine[0]==='o2');
r=await F('forum_tag_save',{id:'baru',name:'Baru'},ad);ok('tag_save: admin 403 (hanya developer)',r.status===403);
r=await F('forum_tag_save',{id:'baru',name:'Baru',color:'#10b981',icon:'🆕'},dv);ok('developer buat tag',r.success);
r=await F('forum_tag_delete',{id:'umum'},dv);ok('hapus tag yang dipakai 409',r.status===409);
r=await F('forum_group_save',{id:'vip',name:'VIP',perms:['discussion.start','bukan.izin']},dv);ok('buat grup (izin asing dibuang)',r.success&&T.forum_groups.find(g=>g.id==='vip').perms.length===1);
r=await F('forum_member_group',{username:'cita',group_id:'vip'},dv);ok('tambah anggota ke grup',r.success);r=await F('forum_user',{username:'cita'});ok('grup tampil di profil',r.user.groups.some(g=>g.id==='vip'));
r=await F('forum_settings_set',{settings:{approve_first_posts:1,post_cooldown_sec:0}},dv);ok('pengaturan: persetujuan post pertama',r.success&&r.settings.approve_first_posts===1);
const eId=mk('eko','user'),e=tk(eId);r=await F('forum_create',{title:'Post pertama eko',content:'menunggu persetujuan',tags:['umum']},e);ok('post pertama butuh persetujuan',r.success&&r.approved===false);const pend=r.id;
r=await F('forum_list',{},c);ok('belum disetujui tak tampil untuk orang lain',!r.discussions.some(d=>d.id===pend));
r=await F('forum_list',{},e);ok('penulis melihat miliknya',r.discussions.some(d=>d.id===pend&&d.approved===false));
r=await F('forum_mod',{discussion_id:pend,op:'approve'},ad);ok('moderator menyetujui',r.success);r=await F('forum_list',{},c);ok('setelah disetujui tampil',r.discussions.some(d=>d.id===pend));
r=await F('forum_notifs',{},e);ok('penulis diberi tahu disetujui',r.notifications.some(n=>n.type==='approved'));
r=await F('forum_home',{},ad);ok('home untuk moderator memuat izin & flag',r.me.perms.includes('discussion.moderate')&&r.me.open_flags===0);
r=await F('forum_settings_set',{settings:{view_requires_login:true}},dv);r=await F('forum_list',{});ok('forum privat: tamu 401',r.status===401);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
