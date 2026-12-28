import crypto from 'crypto';
import nodemailer from 'nodemailer';
process.env.SUPABASE_URL='http://sb.test';process.env.SUPABASE_SERVICE_ROLE_KEY='k';process.env.JWT_SECRET='test-secret-test-secret';
process.env.EMAIL_ID='a@b.c';process.env.EMAIL_PASS='x';
const mails=[];
nodemailer.createTransport=()=>({sendMail:async m=>{mails.push(m);return{messageId:'1',accepted:[m.to],rejected:[]}},close(){}});
// ---- fake PostgREST ----
const T={user_badges:[],user_accounts:[],licenses:[],auth_attempts:[],auth_otps:[],auth_sessions:[],auth_activity:[],user_devices:[],releases:[],audit_log:[],ai_memory:[],autopilot_reports:[],ai_usage:[],ai_feedback:[],trials:[],qris_payments:[],transactions:[],packages:[],portion_history:[],backup_versions:[],referrals:[],referral_uses:[],backups:[],support_tickets:[],support_messages:[],support_presence:[],app_settings:[],canned_replies:[],promo_codes:[],client_errors:[],client_versions:[],release_hashes:[],short_links:[],link_clicks:[]};let seq=1;
const uuid=()=>crypto.randomUUID();
let oc='';const parse=(url)=>{oc='';const u=new URL(url);const t=u.pathname.split('/').pop();const f=[];let order,limit,sel='*';
 for(const [k,v] of u.searchParams){if(k==='select')sel=v;else if(k==='order')order=v;else if(k==='limit')limit=+v;else if(k==='on_conflict'){oc=v}else{const i=v.indexOf('.');f.push([k,v.slice(0,i),v.slice(i+1)])}}return{t,f,order,limit,sel}};
const match=(r,[k,op,v])=>{const x=r[k];switch(op){case'eq':return String(x)===v;case'neq':return String(x)!==v;case'is':return v==='null'?x==null:x!=null;case'ilike':return String(x).toLowerCase()===decodeURIComponent(v).toLowerCase();case'gt':return x>v;case'gte':return x>=v;case'in':return v.replace(/^\(|\)$/g,'').split(',').map(s=>s.replace(/"/g,'')).includes(String(x));default:return true}};
globalThis.fetch=async(url,o={})=>{url=String(url);if(!url.startsWith('http://sb.test'))throw new Error('net '+url);
 const {t,f,order,limit}=parse(url);const tab=T[t];const m=o.method||'GET';const HH=new Headers(o.headers||{});const pref=HH.get('prefer')||'';
 const R=(data,code=200,extra={})=>new Response(JSON.stringify(data),{status:code,headers:{'content-type':'application/json',...extra}});
 if(!tab)return R({code:'42P01',message:'relation does not exist'},404);
 let rows=tab.filter(r=>f.every(x=>match(r,x)));
 if(m==='GET'||m==='HEAD'){if(order){const[c,d]=order.split('.');rows=[...rows].sort((a,b)=>(a[c]>b[c]?1:-1)*(d==='desc'?-1:1))}
  const total=rows.length;if(limit)rows=rows.slice(0,limit);
  const h={'content-range':`0-${Math.max(total-1,0)}/${total}`};
  if(m==='HEAD')return new Response(null,{status:200,headers:h});
  const single=(HH.get('accept')||'').includes('vnd.pgrst.object');
  return R(single?(rows[0]??null):rows,single&&!rows.length?406:200,h)}
 const body=o.body?JSON.parse(o.body):null;
 if(m==='POST'){const arr=Array.isArray(body)?body:[body];const out=[];for(const b of arr){
   if(pref.includes('merge-duplicates')){const cols=oc?oc.split(','):['user_id','device_id'];const ex=tab.find(r=>cols.every(c=>r[c]===b[c]));if(ex){Object.assign(ex,b);out.push(ex);continue}}
   const r={...b};if(!r.id&&t!=='user_devices'){r.id=['auth_otps','auth_sessions','licenses','user_accounts'].includes(t)?uuid():seq++}if(!r.created_at)r.created_at=new Date().toISOString();
   if(t==='user_accounts'){r.device_ids=r.device_ids||[];r.device_id=r.device_id||null}if(t==='auth_otps'){r.attempts=r.attempts||0;r.consumed_at=r.consumed_at||null}if(t==='auth_sessions'){r.revoked_at=null;r.last_used_at=r.created_at}
   tab.push(r);out.push(r)}
  return R(pref.includes('return=representation')?out:null,201)}
 if(m==='PATCH'){rows.forEach(r=>Object.assign(r,body));return R(pref.includes('return=representation')?rows:null,200)}
 if(m==='DELETE'){for(const r of rows)tab.splice(tab.indexOf(r),1);return R(null,204)}
 return R(null,200)};
const {default:h}=await import('../api/config.js');
let ip=1;const call=async(method,body,tok,q={},origin,xh)=>{let out;const hd={'x-forwarded-for':'9.9.9.'+ip,...(xh||{})};if(tok)hd.authorization='Bearer '+tok;if(origin)hd.origin=origin;const heads={};
 const res={s:200,setHeader(k,v){heads[k]=v},status(c){this.s=c;return this},json(d){out={status:this.s,heads,...d};return this},end(){out={status:this.s,heads}}};
 await h({method,query:q,body,headers:hd},res);return out};
const R=[];const ok=(n,c)=>R.push((c?'PASS ':'FAIL ')+n);
const lastCode=()=>mails.at(-1).text.match(/\b(\d{6})\b/)[1];
const SALT='MINDSTUDIO2026',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
let r;
r=await call('POST',{action:'register',username:'Bad Name',email:'x',password:'a'});ok('register validasi gagal 400',r.status===400);
r=await call('POST',{action:'register',username:'budi',email:'budi@x.id',password:'abcdefgh'});ok('password tanpa angka ditolak',r.status===400&&r.code==='WEAK_PASSWORD');
r=await call('POST',{action:'register',username:'budi',email:'budi@x.id',password:'Rahasia123'});ok('register ok + email OTP terkirim',r.success&&mails.length===1&&/Kode Verifikasi/.test(mails[0].subject));
r=await call('POST',{action:'register',username:'budi',email:'lain@x.id',password:'Rahasia123'});ok('username ganda 409',r.status===409);
r=await call('POST',{action:'login',username:'budi',password:'Rahasia123'});ok('login belum verifikasi => 403 EMAIL_NOT_VERIFIED',r.status===403&&r.code==='EMAIL_NOT_VERIFIED');
r=await call('POST',{action:'login',username:'budi',password:'salahsalah1'});ok('belum verifikasi + password salah => 401 (tidak bocor)',r.status===401);
r=await call('POST',{action:'verify_email',email:'budi@x.id',code:'000000'});ok('OTP salah 400',r.status===400&&r.code==='OTP_INVALID');
r=await call('POST',{action:'resend_verification',email:'budi@x.id'});ok('kirim ulang <60 dtk ditahan/disamarkan 429',r.status===429||r.success);
T.auth_otps.forEach(o=>o.created_at=new Date(Date.now()-120000).toISOString());
const vcode=lastCode();r=await call('POST',{action:'verify_email',email:'budi@x.id',code:vcode});ok('verifikasi email ok',r.success);
ok('email selamat datang terkirim',/Akun MindHUB Anda Aktif/.test(mails.at(-1).subject));
r=await call('POST',{action:'verify_email',email:'budi@x.id',code:vcode});ok('OTP sekali pakai',r.status===400);
const lic={id:uuid(),device_id:'DEVA0001',user_id:null,status:'active',exp_date:'2030-01-01'};T.licenses.push(lic,{id:uuid(),device_id:'DEVB0001',user_id:'orang-lain',status:'active'});
r=await call('POST',{action:'login',username:'budi',password:'Rahasia123',device_id:'DEVA0001'});ok('login ok + token + refresh + user',r.success&&r.token&&r.refresh_token&&r.user.username==='budi');
ok('device ikut tertaut & lisensi dimiliki',r.user.device_ids.includes('DEVA0001')&&String(lic.user_id)===String(T.user_accounts[0].id));
ok('email keamanan perangkat baru',mails.some(m=>/Perangkat baru/.test(m.subject)));
const tok=r.token,rt=r.refresh_token;
r=await call('POST',{action:'me'},tok);ok('me: profil + status perangkat',r.success&&r.devices[0].status==='active'&&r.devices[0].days_left>0);
r=await call('POST',{action:'me'},null);ok('me tanpa token 401',r.status===401);
r=await call('POST',{action:'link_device',device_id:'DEVB0001'},tok);ok('rebut device milik akun lain ditolak 409',r.status===409&&r.code==='DEVICE_OWNED');
r=await call('POST',{action:'link_device',device_id:'DEVNEW01'},tok);ok('link device baru ok (buat lisensi inactive)',r.success&&r.device_ids.length===2);
await call('POST',{action:'link_device',device_id:'DEVNEW02'},tok);
r=await call('POST',{action:'link_device',device_id:'DEVNEW03'},tok);ok('batas 3 device 400 DEVICE_LIMIT',r.status===400&&r.code==='DEVICE_LIMIT');
r=await call('POST',{action:'device_label',device_id:'DEVA0001',label:'Laptop Dapur'},tok);ok('label perangkat',r.success);
r=await call('POST',{action:'update_avatar',avatar:'data:image/png;base64,AAAA'},tok);ok('avatar valid tersimpan',r.success);
r=await call('POST',{action:'update_avatar',avatar:'http://evil/x.png'},tok);ok('avatar non-data-url ditolak',r.status===400);
r=await call('POST',{action:'release_save',version:'1.0',download_url:'https://x.id/a.js'},tok);ok('release_save user biasa 403',r.status===403);
r=await call('POST',{action:'release_get'},tok);ok('release_get user biasa 403',r.status===403);
r=await call('POST',{action:'list_devices'},tok);ok('list_devices bawa label',r.devices.find(d=>d.device_id==='DEVA0001').label==='Laptop Dapur');
r=await call('POST',{action:'unlink_device',device_id:'DEVNEW02'},tok);ok('unlink ok',r.success&&r.device_ids.length===2);
r=await call('POST',{action:'activity'},tok);ok('log aktivitas terisi',r.success&&r.activity.length>=3);
r=await call('POST',{action:'refresh',refresh_token:rt});ok('refresh: token baru + refresh dirotasi',r.success&&r.token&&r.refresh_token&&r.refresh_token!==rt);
const rt2=r.refresh_token;
r=await call('POST',{action:'refresh',refresh_token:rt});ok('refresh lama tidak bisa dipakai lagi',r.status===401);
r=await call('POST',{action:'change_password_otp',old_password:'salah12345',new_password:'BaruBaru123'},tok);ok('ganti password: password lama salah 400',r.status===400);
T.auth_otps.forEach(o=>o.created_at=new Date(Date.now()-120000).toISOString());
r=await call('POST',{action:'change_password_otp',old_password:'Rahasia123',new_password:'BaruBaru123'},tok);ok('ganti password: OTP terkirim',r.success);
r=await call('POST',{action:'change_password',code:lastCode(),new_password:'BaruBaru123'},tok);ok('ganti password ok',r.success);
ok('email keamanan password diubah',/Password akun MindHUB/.test(mails.at(-1).subject));
r=await call('POST',{action:'me'},tok);ok('sesi saat ini tetap valid',r.success);
r=await call('POST',{action:'login',username:'budi',password:'BaruBaru123'});ok('login password baru ok',r.success);
const tokB=r.token;
r=await call('POST',{action:'logout'},tokB);ok('logout ok',r.success);
r=await call('POST',{action:'me'},tokB);ok('token setelah logout dicabut 401',r.status===401&&r.code==='SESSION_REVOKED');
r=await call('POST',{action:'forgot_password',email:'tidak@ada.id'});ok('lupa password email tak terdaftar: respons sama (anti-enumerasi)',r.success&&r.message.startsWith('Jika email'));
const nm=mails.length;
T.auth_otps.forEach(o=>o.created_at=new Date(Date.now()-120000).toISOString());
r=await call('POST',{action:'forgot_password',email:'budi@x.id'});ok('lupa password terdaftar: email reset terkirim',r.success&&mails.length===nm+1&&/Reset/.test(mails.at(-1).subject));
const code=lastCode();
r=await call('POST',{action:'reset_password',email:'budi@x.id',code,new_password:'Pulih12345'});ok('reset password ok',r.success);
r=await call('POST',{action:'me'},tok);ok('semua sesi lama dicabut setelah reset',r.status===401);
r=await call('POST',{action:'login',username:'budi',password:'Pulih12345'});ok('login pakai password hasil reset',r.success);
// brute force
for(let i=0;i<5;i++)await call('POST',{action:'login',username:'budi',password:'ngasal'+i});
r=await call('POST',{action:'login',username:'budi',password:'Pulih12345'});ok('lockout setelah 5 gagal => 429',r.status===429&&r.code==='RATE_LIMITED');
T.auth_attempts.length=0;
// OTP brute force
T.auth_otps.forEach(o=>o.created_at=new Date(Date.now()-120000).toISOString());
await call('POST',{action:'forgot_password',email:'budi@x.id'});ip++;
for(let i=0;i<5;i++)await call('POST',{action:'reset_password',email:'budi@x.id',code:'11111'+i,new_password:'Zzzzzz1234'});
r=await call('POST',{action:'reset_password',email:'budi@x.id',code:lastCode(),new_password:'Zzzzzz1234'});ok('OTP terkunci setelah 5 salah',r.status===429&&r.code==='OTP_LOCKED');
// legacy hash upgrade
T.user_accounts.push({id:uuid(),uuid:'123456',username:'lama',email:'lama@x.id',password_hash:sha('Lama12345'),role:'user',email_verified:true});
r=await call('POST',{action:'login',username:'lama',password:'Lama12345'});ok('hash lama tanpa salt masih bisa login',r.success);
ok('hash di-upgrade ke format kanonik',T.user_accounts.at(-1).password_hash===sha('Lama12345'+SALT));
T.user_accounts.push({id:uuid(),uuid:'654321',username:'polos',email:'p@x.id',password_hash:'plain1234',role:'user',email_verified:true});
r=await call('POST',{action:'login',username:'polos',password:'plain1234'});ok('teks polos lama login + di-upgrade',r.success&&T.user_accounts.at(-1).password_hash===sha('plain1234'+SALT));
r=await call('POST',{action:'login',username:'%',password:'x'});ok('wildcard % tidak cocok ke akun mana pun',r.status===401);
r=await call('POST',{action:'send_verification_email',to:'korban@x.id',code:'123456'});ok('action kirim-email-terbuka dihapus (410)',r.status===410);
r=await call('POST',{action:'ngawur'});ok('action tak dikenal 400',r.status===400);
r=await call('GET',null,null,{});ok('GET config publik tanpa SMTP',r.success&&r.supabaseUrl&&!r.smtp);
r=await call('GET',null,null,{health:'deep'});ok('health deep',r.status===200&&r.checks.database==='ok'&&r.checks.table_auth_otps==='ok');
r=await call('OPTIONS',null,null,{},'https://evil.example');ok('CORS: origin asing tidak diizinkan',!r.heads['Access-Control-Allow-Origin']);
r=await call('OPTIONS',null,null,{},'https://mindspace-id.vercel.app');ok('CORS: origin portal diizinkan',r.heads['Access-Control-Allow-Origin']==='https://mindspace-id.vercel.app');

// ---- fitur tambahan ----
T.auth_attempts.length=0;
const FID=uuid();T.user_accounts.push({id:FID,uuid:'777777',username:'fitur',email:'f@x.id',password_hash:sha('Fitur12345'),role:'user',email_verified:true,device_ids:['DEVF0001'],device_id:'DEVF0001'});
T.licenses.push({id:uuid(),device_id:'DEVF0001',user_id:FID,status:'inactive',exp_date:null});
const tok2=(await call('POST',{action:'login',username:'fitur',password:'Fitur12345'})).token;
const {crc16,qrisStaticToDynamic}=await import('../api/_lib/features.js');
const tlv=(i,v)=>i+String(v.length).padStart(2,'0')+v;
const stBody=tlv('00','01')+tlv('01','11')+tlv('26',tlv('00','ID.CO.TEST')+tlv('01','123'))+tlv('52','5812')+tlv('53','360')+tlv('58','ID')+tlv('59','TOKO')+tlv('60','JAKARTA')+'6304';
const STATIC=stBody+crc16(stBody);process.env.QRIS_STATIC=STATIC;
const dyn=qrisStaticToDynamic(STATIC,25017);
ok('QRIS dinamis: tag 01=12, ada nominal, CRC valid',dyn.includes('010212')&&dyn.includes('540525017')&&dyn.slice(-4)===crc16(dyn.slice(0,-4))&&dyn.indexOf('5405')<dyn.indexOf('5802'));
ok('QRIS rusak ditolak',(()=>{try{qrisStaticToDynamic('abc',1000);return false}catch{return true}})());
T.packages.push({id:1,hari:7,harga:25000});
r=await call('POST',{action:'trial_start',device_id:'DEVF0001'},tok2);ok('trial perangkat tertaut ok (exp besok)',r.success&&/^\d{4}-\d{2}-\d{2}$/.test(r.exp_date));
r=await call('POST',{action:'trial_start',device_id:'DEVF0001'},tok2);ok('trial kedua ditolak 409',r.status===409);
r=await call('POST',{action:'trial_start',device_id:'DEVB0001'},tok2);ok('trial device milik orang lain ditolak 403',r.status===403);
r=await call('POST',{action:'trial_status'},tok2);ok('trial_status used',r.success&&r.used===true&&r.eligible===false);
r=await call('POST',{action:'qris_create',device_id:'TIDAKADA',paket_hari:7});ok('qris device tak terdaftar 404',r.status===404);
r=await call('POST',{action:'qris_create',device_id:'DEVF0001',paket_hari:7});ok('qris_create ok nominal unik >25000',r.success&&r.amount>25000&&r.amount<=25099&&r.payload.includes('54'+String(String(r.amount).length).padStart(2,'0')+r.amount));
const qref=r.ref;
r=await call('POST',{action:'qris_status',ref:qref});ok('qris_status pending',r.success&&r.status==='pending');
r=await call('POST',{action:'admin_dashboard'},tok2);ok('dashboard admin: user biasa 403',r.status===403);
r=await call('POST',{action:'admin_qris_confirm',ref:qref},tok2);ok('konfirmasi QRIS: user biasa 403',r.status===403);
T.user_accounts.find(u=>u.id===FID).role='admin';
r=await call('POST',{action:'admin_dashboard'},tok2);ok('dashboard admin ok',r.success&&r.chart.days.length===14&&r.summary.trials_total===1);
const before=T.licenses.find(l=>l.device_id==='DEVF0001').exp_date;
r=await call('POST',{action:'admin_qris_confirm',ref:qref},tok2);ok('konfirmasi QRIS ok + lisensi +7 hari',r.success&&T.licenses.find(l=>l.device_id==='DEVF0001').exp_date>before&&T.transactions.length===1);
r=await call('POST',{action:'admin_qris_confirm',ref:qref},tok2);ok('konfirmasi ganda 409 (idempoten)',r.status===409&&T.transactions.length===1);
r=await call('POST',{action:'my_transactions'},tok2);ok('riwayat + nomor struk',r.success&&r.transactions.length===1&&/^MS-/.test(r.transactions[0].receipt_no));
r=await call('POST',{action:'admin_audit'},tok2);ok('log audit memuat trial & qris',r.success&&r.logs.some(x=>x.action==='trial_started')&&r.logs.some(x=>x.action==='qris_confirmed'));
T.portion_history.push({device_id:'DEVF0001',day:new Date().toISOString().slice(0,10),besar:10,kecil:5,total_kpm:3,libur:1});
r=await call('POST',{action:'portion_history',device_id:'DEVF0001'},tok2);ok('grafik porsi data milik sendiri',r.success&&r.points.length===1);
r=await call('POST',{action:'portion_history',device_id:'DEVB0001'},tok2);ok('grafik porsi device orang lain 403',r.status===403);

// ---- v4: notifikasi, referral, backup berversi ----
r=await call('POST',{action:'notifications'},tok2);ok('notifikasi memuat daftar + sorted',r.success&&Array.isArray(r.notifications));
T.licenses.find(l=>l.device_id==='DEVF0001').exp_date=new Date(Date.now()+2*864e5).toISOString().slice(0,10);
r=await call('POST',{action:'notifications'},tok2);ok('notifikasi lisensi <=3 hari = danger',r.notifications.some(n=>n.id==='exp-DEVF0001'&&n.level==='danger'));
r=await call('POST',{action:'referral_info'},tok2);ok('referral_info membuat kode MSxxxxxx',r.success&&/^MS[A-Z0-9]{6}$/.test(r.code));const RC=r.code;
r=await call('POST',{action:'referral_redeem',code:RC},tok2);ok('kode sendiri ditolak',r.status===400&&r.code==='SELF_REFERRAL');
const NID=uuid();T.user_accounts.push({id:NID,uuid:'888888',username:'baru2',email:'b2@x.id',password_hash:sha('Baru123456'),role:'user',email_verified:true,device_ids:['DEVN0002'],device_id:'DEVN0002',created_at:new Date().toISOString()});
T.licenses.push({id:uuid(),device_id:'DEVN0002',user_id:NID,status:'inactive',exp_date:null});
const tok3=(await call('POST',{action:'login',username:'baru2',password:'Baru123456'})).token;
r=await call('POST',{action:'referral_redeem',code:'MSZZZZZZ'},tok3);ok('kode tak dikenal 404',r.status===404);
r=await call('POST',{action:'referral_redeem',code:RC},tok3);ok('referral_redeem ok',r.success);
r=await call('POST',{action:'referral_redeem',code:RC},tok3);ok('pakai kode dua kali 409',r.status===409);
r=await call('POST',{action:'referral_claim',device_id:'DEVF0001'},tok3);ok('klaim ke device bukan milik 403',r.status===403);
r=await call('POST',{action:'referral_claim',device_id:'DEVN0002'},tok3);ok('referee klaim +3 hari',r.success&&r.days===3);
r=await call('POST',{action:'referral_claim',device_id:'DEVN0002'},tok3);ok('klaim ganda 409',r.status===409);
const expBefore=T.licenses.find(l=>l.device_id==='DEVF0001').exp_date;
r=await call('POST',{action:'referral_claim',device_id:'DEVF0001'},tok2);ok('referrer klaim +3 hari',r.success&&r.days===3&&T.licenses.find(l=>l.device_id==='DEVF0001').exp_date>expBefore);
T.backup_versions.push({id:101,device_id:'DEVF0001',created_at:new Date().toISOString(),backup_data:{dataKPM:[{sekolah:'A'}]},size_bytes:30,kpm_count:1,label:null});
T.backup_versions.push({id:102,device_id:'DEVB0001',created_at:new Date().toISOString(),backup_data:{dataKPM:[]},size_bytes:10,kpm_count:0});
r=await call('POST',{action:'backup_versions',device_id:'DEVF0001'},tok2);ok('daftar versi backup milik sendiri',r.success&&r.versions.length===1);
r=await call('POST',{action:'backup_versions',device_id:'DEVB0001'},tok2);ok('admin boleh MELIHAT daftar versi backup orang lain',r.success&&r.versions.length===1);r=await call('POST',{action:'backup_versions',device_id:'DEVF0001'},tok3);ok('versi backup orang lain 403 (user biasa)',r.status===403);
r=await call('POST',{action:'backup_version_get',id:102},tok2);ok('admin boleh melihat isi versi orang lain',r.success);r=await call('POST',{action:'backup_version_get',id:102},tok3);ok('ambil versi orang lain 403 (user biasa)',r.status===403);r=await call('POST',{action:'backup_restore',id:102},tok2);ok('admin TIDAK boleh memulihkan backup orang lain (403)',r.status===403);r=await call('POST',{action:'backup_version_delete',id:102},tok2);ok('admin TIDAK boleh menghapus versi orang lain (403)',r.status===403);
r=await call('POST',{action:'backup_version_get',id:101},tok2);ok('ambil versi sendiri',r.success&&r.version.backup_data.dataKPM.length===1);
r=await call('POST',{action:'backup_version_label',id:101,label:'Sebelum audit'},tok2);ok('label versi',r.success&&T.backup_versions[0].label==='Sebelum audit');
r=await call('POST',{action:'backup_restore',id:101},tok2);ok('pulihkan versi jadi backup aktif',r.success&&T.backups.some(b=>b.device_id==='DEVF0001'));
r=await call('POST',{action:'backup_version_delete',id:101},tok2);ok('hapus versi',r.success&&!T.backup_versions.some(b=>b.id===101));

// ---- migrasi device (admin) ----
T.licenses.push({id:uuid(),device_id:'DEVSRC01',user_id:FID,status:'active',exp_date:'2030-05-05',sppg_name:'SPPG X'});
T.user_accounts.find(u=>u.id===FID).device_ids.push('DEVSRC01');
T.backups.push({device_id:'DEVSRC01',backup_data:{dataKPM:[1]},updated_at:new Date().toISOString()});
r=await call('POST',{action:'admin_transfer_device',source:'DEVSRC01',target:'DEVDST01'},tok3);ok('migrasi: user biasa 403',r.status===403);
r=await call('POST',{action:'admin_transfer_device',source:'DEVSRC01',target:'DEVSRC01'},tok2);ok('migrasi: asal=tujuan 400',r.status===400);
r=await call('POST',{action:'admin_transfer_device',source:'DEVSRC01',target:'DEVB0001'},tok2);ok('migrasi: tujuan milik akun lain 409',r.status===409);
r=await call('POST',{action:'admin_transfer_device',source:'DEVSRC01',target:'DEVDST01'},tok2);
ok('migrasi ok: lisensi pindah, asal nonaktif, backup & akun ikut',r.success&&T.licenses.find(l=>l.device_id==='DEVDST01').exp_date==='2030-05-05'&&T.licenses.find(l=>l.device_id==='DEVSRC01').status==='inactive'&&T.backups.some(b=>b.device_id==='DEVDST01')&&!T.backups.some(b=>b.device_id==='DEVSRC01')&&T.user_accounts.find(u=>u.id===FID).device_ids.includes('DEVDST01'));

// ---- AI: memori, umpan balik, log ----
r=await call('POST',{action:'ai_memory_set',items:['Kurir Budi berangkat 07.30','  ','x'.repeat(300)]},tok2);ok('ai memori set',r.success&&r.items.length===2&&r.items[1].length===200);
r=await call('POST',{action:'ai_memory_get'},tok2);ok('ai memori get',r.success&&r.items[0].startsWith('Kurir'));
r=await call('POST',{action:'ai_memory_get'},tok3);ok('ai memori terpisah per user',r.success&&r.items.length===0);
r=await call('POST',{action:'ai_feedback',rating:-1,scope:'portal',question:'q',answer:'a'},tok3);ok('ai feedback',r.success);
r=await call('POST',{action:'ai_stats'},tok3);ok('ai stats user biasa 403',r.status===403);
r=await call('POST',{action:'ai_stats'},tok2);ok('ai stats admin',r.success&&r.negatif===1);
r=await call('POST',{action:'ai_log',event:'hapus_semua'},tok2);ok('ai log jenis tak dikenal 400',r.status===400);
r=await call('POST',{action:'ai_log',event:'autopilot_action',target:'DEV1',detail:'ok'},tok2);ok('ai log tulis audit',r.success&&T.audit_log.some(a=>a.action==='ai:autopilot_action'));

// ---- Autopilot terjadwal & pemakaian AI ----
T.autopilot_reports.push({id:1,created_at:new Date().toISOString(),summary:'1 mendesak',findings:[{level:'danger',title:'x'}],counts:{total:1,danger:1,warn:0,info:0}});
T.ai_usage.push({user_id:String(FID),day:new Date().toISOString().slice(0,10),n:7});
r=await call('POST',{action:'autopilot_latest'},tok3);ok('autopilot_latest user biasa 403',r.status===403);
r=await call('POST',{action:'autopilot_latest'},tok2);ok('autopilot_latest admin',r.success&&r.report&&r.report.counts.total===1);
r=await call('POST',{action:'notifications'},tok2);ok('notifikasi admin memuat laporan autopilot',r.notifications.some(n=>n.view==='autopilot'&&n.level==='danger'));
r=await call('POST',{action:'notifications'},tok3);ok('notifikasi user biasa tanpa autopilot',!r.notifications.some(n=>n.view==='autopilot'));
r=await call('POST',{action:'ai_usage_stats'},tok2);ok('ai_usage_stats admin',r.success&&r.tujuh_hari===7);
r=await call('POST',{action:'ai_usage_stats'},tok3);ok('ai_usage_stats user biasa 403',r.status===403);
r=await call('POST',{action:'ticket_create',subject:'Lisensi tidak aktif',message:'Lisensi saya belum aktif setelah bayar'},tok3);ok('ticket_create',r.success&&/^TKT-/.test(r.ticket.code)&&r.admin_online===false);const TID=r.ticket.id;
r=await call('POST',{action:'ticket_create',subject:'x',message:'pendek'},tok3);ok('ticket_create validasi',r.success===false);
r=await call('POST',{action:'ticket_list'},tok3);ok('ticket_list milik sendiri',r.tickets.length===1);
r=await call('POST',{action:'ticket_get',id:TID},tok2);ok('admin bisa lihat tiket',r.success&&r.messages.length===2);
r=await call('POST',{action:'ticket_reply',id:TID,message:'Catatan internal',internal:true},tok2);ok('catatan internal admin',r.success);
r=await call('POST',{action:'ticket_get',id:TID},tok3);ok('user tidak melihat catatan internal',(r.messages||[]).every(m=>!m.internal)&&r.messages.length===2);
r=await call('POST',{action:'ticket_reply',id:TID,message:'Sudah kami cek, mohon tunggu'},tok2);ok('admin membalas',r.success);
r=await call('POST',{action:'ticket_list'},tok3);ok('status waiting_user setelah balasan admin',r.tickets[0].status==='waiting_user'&&!!r.tickets[0].first_response_at);
r=await call('POST',{action:'ticket_reply',id:TID,message:'Terima kasih, sudah bisa'},tok3);ok('user membalas',r.success);
r=await call('POST',{action:'ticket_set_status',id:TID,status:'resolved'},tok3);ok('user tidak boleh set resolved',r.status===403);
r=await call('POST',{action:'ticket_set_status',id:TID,status:'closed'},tok2);ok('admin menutup tiket',r.success);
r=await call('POST',{action:'ticket_reply',id:TID,message:'balasan setelah tutup'},tok3);ok('balas tiket tertutup ditolak',r.status===409);
r=await call('POST',{action:'ticket_set_status',id:TID,status:'open'},tok3);ok('user buka ulang',r.success);
r=await call('POST',{action:'admin_ticket_list',status:'active'},tok2);ok('admin_ticket_list',r.success&&r.tickets.length===1);
r=await call('POST',{action:'admin_ticket_list'},tok3);ok('admin_ticket_list user 403',r.status===403);
r=await call('POST',{action:'admin_support_ping'},tok2);r=await call('POST',{action:'support_status'},tok3);ok('presence admin online',r.success&&r.admin_online===true&&r.email==='support@minduniverse.id');

// ---- batch besar: ops ----
const DVID=uuid();T.user_accounts.push({id:DVID,uuid:'888888',username:'devx',email:'d@x.id',password_hash:sha('Devx123456'),role:'developer',email_verified:true,device_ids:[],device_id:null});
const tokD=(await call('POST',{action:'login',username:'devx',password:'Devx123456'})).token;

r=await call('POST',{action:'payment_config'});ok('payment_config default mode both/legacy',r.success&&r.mode==='both');
r=await call('POST',{action:'dev_payment_get'},tok2);ok('dev_payment_get admin ditolak',r.status===403);
r=await call('POST',{action:'dev_payment_get'},tokD);ok('dev_payment_get developer',r.success&&r.options.some(o=>o.id==='tokopay'));
r=await call('POST',{action:'dev_qris_save',label:'Toko A',payload:'ngawur'},tokD);ok('dev_qris_save payload tak valid ditolak',r.status===400);
const _qs=(await import('../api/_lib/features.js'));
const QV=STATIC;
if(QV){r=await call('POST',{action:'dev_qris_save',label:'Toko A',payload:QV},tokD);ok('dev_qris_save valid',r.success);
 r=await call('POST',{action:'dev_payment_get'},tokD);const qid=r.options.find(o=>o.label==='Toko A').id;ok('preview payload dimasker',!JSON.stringify(r).includes(QV));
 r=await call('POST',{action:'dev_payment_select',active:qid},tokD);ok('pilih QRIS statis',r.success);
 r=await call('POST',{action:'payment_config'});ok('payment_config mode static',r.mode==='static'&&r.label==='Toko A');
 r=await call('POST',{action:'dev_qris_delete',id:qid},tokD);ok('hapus QRIS aktif ditolak',r.status===409);
 r=await call('POST',{action:'dev_payment_select',active:'tokopay'},tokD);ok('pilih tokopay',r.success);
 r=await call('POST',{action:'qris_create',device_id:'DEVF0001',paket_hari:30});ok('qris_create saat tokopay aktif ditolak',r.status===409&&r.code==='METHOD_DISABLED');
 r=await call('POST',{action:'dev_payment_select',active:qid},tokD);
}
r=await call('POST',{action:'dev_payment_select',active:'tidakada'},tokD);ok('metode tak dikenal ditolak',r.status===400);
// flags & notice
r=await call('POST',{action:'admin_flag_set',name:'ai',on:false},tokD);ok('flag set',r.success&&r.flags.ai.on===false);
r=await call('POST',{action:'app_notice',device_id:'X1'});ok('app_notice flag ai off',r.success&&r.flags.ai===false);
r=await call('POST',{action:'admin_flag_set',name:'beta',on:true,percent:0},tokD);r=await call('POST',{action:'app_notice',device_id:'X1'});ok('flag percent 0 = off',r.flags.beta===false);
r=await call('POST',{action:'admin_flag_set',name:'ai',remove:true},tokD);ok('flag dihapus',r.success&&!r.flags.ai);
r=await call('POST',{action:'admin_maintenance_set',on:true,text:'Pemeliharaan malam ini'},tok2);ok('maintenance set oleh admin',r.success);
r=await call('POST',{action:'app_notice'});ok('app_notice maintenance aktif',r.maintenance&&r.maintenance.text.includes('Pemeliharaan'));
r=await call('POST',{action:'admin_rollout_set',percent:30},tokD);ok('rollout set',r.success&&r.rollout.percent===30);
r=await call('POST',{action:'admin_rollout_set',percent:30},tok2);ok('rollout admin ditolak',r.status===403);
// referral cfg & diag
r=await call('POST',{action:'admin_referral_set',enabled:true,days:5,max_uses:10,new_days:0,require_unpaid:false},tokD);ok('referral cfg',r.success&&r.referral.days===5&&r.referral.new_days===0);
r=await call('POST',{action:'admin_referral_diag'},tok2);ok('referral diag',r.success&&r.checks.every(c=>c.ok));
r=await call('POST',{action:'referral_info'},tok2);ok('referral_info pakai cfg',r.success&&r.bonus_days===5&&r.max_uses===10);
r=await call('POST',{action:'admin_referral_set',enabled:false},tokD);r=await call('POST',{action:'referral_info'},tok2);ok('referral nonaktif',r.success&&r.enabled===false);
r=await call('POST',{action:'admin_referral_set',enabled:true,days:3,max_uses:20,new_days:14,require_unpaid:true},tokD);
r=await call('POST',{action:'referral_leaderboard'},tok2);ok('leaderboard',r.success&&Array.isArray(r.top));
// segmen & broadcast
r=await call('POST',{action:'admin_segments'},tok2);ok('admin_segments',r.success&&typeof r.segments.semua==='number');
r=await call('POST',{action:'admin_broadcast',title:'Halo',body:'Pengumuman uji',segment:'semua',preview:true},tok2);ok('broadcast preview',r.success&&typeof r.recipients==='number');
r=await call('POST',{action:'admin_broadcast',title:'Halo',body:'Pengumuman uji',segment:'semua'},tok2);ok('broadcast kirim',r.success&&r.announcement.id);
r=await call('POST',{action:'notifications'},tok3);ok('pengumuman masuk notifikasi',r.success&&(r.items||r.notifications||[]).some(n=>String(n.id).startsWith('ann-')));
// prefs
r=await call('POST',{action:'prefs_set',email:false,bell:true,types:{announce:false}},tok3);ok('prefs set',r.success&&r.prefs.email===false);
r=await call('POST',{action:'notifications'},tok3);ok('prefs announce off menyaring',!(r.items||r.notifications||[]).some(n=>String(n.id).startsWith('ann-')));
r=await call('POST',{action:'prefs_get'},tok3);ok('prefs get',r.prefs.types.announce===false);
// pencarian
r=await call('POST',{action:'admin_user_search',q:'fitur'},tok2);ok('cari pengguna',r.success&&r.results.length>=1);
r=await call('POST',{action:'admin_user_search',q:'f'},tok2);ok('cari terlalu pendek',r.status===400);
r=await call('POST',{action:'admin_user_search',q:'fitur'},tok3);ok('cari oleh user 403',r.status===403);
// promo
r=await call('POST',{action:'admin_promo_save',code:'HEMAT10',kind:'percent',value:10,max_uses:1},tok2);ok('promo save',r.success);
r=await call('POST',{action:'promo_check',code:'HEMAT10'});ok('promo valid',r.valid===true);
r=await call('POST',{action:'promo_check',code:'TIDAKADA'});ok('promo tak ada',r.valid===false);
r=await call('POST',{action:'admin_promo_list'},tok2);ok('promo list',r.promos.length===1);
r=await call('POST',{action:'admin_promo_delete',code:'HEMAT10'},tok2);r=await call('POST',{action:'admin_promo_list'},tok2);ok('promo delete',r.promos.length===0);
// kesehatan & galat
r=await call('POST',{action:'admin_health'},tok2);ok('health',r.success&&r.db===true&&r.env&&Array.isArray(r.problems));
r=await call('POST',{action:'client_error',version:'3.8.0',message:'TypeError x',page:'distribution'});ok('client_error publik',r.success);
r=await call('POST',{action:'admin_error_groups'},tok2);ok('error groups',r.success&&r.groups.length===1&&r.groups[0].count===1);
// izin admin
r=await call('POST',{action:'admin_perms_list'},tokD);ok('perms list',r.success&&r.admins.some(a=>a.username==='fitur'));
r=await call('POST',{action:'admin_perms_set',user_id:FID,allow:['audit']},tokD);ok('perms set',r.success);
r=await call('POST',{action:'admin_ticket_list'},tok2);ok('admin tanpa izin tiket ditolak',r.status===403&&r.code==='NO_PERMISSION');
r=await call('POST',{action:'admin_qris_list'},tok2);ok('admin tanpa izin payments ditolak',r.status===403);
r=await call('POST',{action:'admin_audit'},tok2);ok('admin dengan izin audit boleh',r.success);
r=await call('POST',{action:'admin_perms_set',user_id:FID,allow:['tickets','payments','users','broadcast','audit']},tokD);ok('perms dipulihkan',r.success);
r=await call('POST',{action:'admin_audit',export:true},tok2);ok('audit export csv',r.success&&r.csv.startsWith('waktu,aktor'));
// tiket ekstra
r=await call('POST',{action:'canned_save',title:'Sapaan',body:'Halo, kami cek dulu ya.'},tok2);ok('canned save',r.success);
r=await call('POST',{action:'canned_list'},tok2);ok('canned list',r.replies.length===1);
r=await call('POST',{action:'ticket_create',subject:'Tiket kedua uji',message:'Pesan kedua untuk uji gabung'},tok3);const T2=T.support_tickets[T.support_tickets.length-1].id;
r=await call('POST',{action:'ticket_assign',id:T2,to:'fitur'},tok2);ok('ticket assign',r.success);
r=await call('POST',{action:'admin_ticket_list',status:'active',mine:true},tok2);ok('filter tiket saya',r.success&&r.tickets.every(t=>t.assigned_to==='fitur'));
r=await call('POST',{action:'ticket_merge',id:T2,into:T.support_tickets[0].id},tok2);ok('ticket merge',r.success);
r=await call('POST',{action:'ticket_merge',id:T2,into:T2},tok2);ok('merge ke diri sendiri ditolak',r.status===400||r.status===409);
// user
r=await call('POST',{action:'export_my_data'},tok3);ok('export data',r.success&&r.profile.username==='baru2'&&Array.isArray(r.tickets));
r=await call('POST',{action:'weekly_summary'},tok2);ok('weekly summary',r.success&&Array.isArray(r.devices));
r=await call('POST',{action:'release_info'},tok3);ok('release info',r.success&&Array.isArray(r.releases));
r=await call('POST',{action:'admin_reconcile'},tok2);ok('reconcile',r.success&&r.summary);
r=await call('POST',{action:'admin_churn'},tok2);ok('churn',r.success&&Array.isArray(r.users));
// batas perangkat keluarga/tim (fitur 14)
r=await call('POST',{action:'admin_device_limit_set',user_id:NID,tier:'keluarga',max_devices:5},tok3);ok('device limit user biasa 403',r.status===403);
r=await call('POST',{action:'admin_device_limit_set',user_id:NID,tier:'keluarga',max_devices:5,note:'Paket Keluarga'},tokD);ok('device limit keluarga diset 5',r.success&&r.max_devices===5&&r.tier==='keluarga');
r=await call('POST',{action:'me'},tok3);ok('me tampilkan max_devices=5',r.success&&r.user.max_devices===5&&r.user.device_tier==='keluarga');
r=await call('POST',{action:'admin_device_limits_get'},tokD);ok('admin_device_limits_get muat baru2',r.success&&r.limits.some(l=>l.username==='baru2'&&l.max_devices===5));
r=await call('POST',{action:'admin_user_search',q:'baru2'},tok2);ok('user_search muat max_devices',r.success&&(r.results.find(x=>x.user.username==='baru2')||{user:{}}).user.max_devices===5);
for(const dv of ['DEVFAM01','DEVFAM02','DEVFAM03','DEVFAM04']){await call('POST',{action:'link_device',device_id:dv},tok3);}
r=await call('POST',{action:'list_devices'},tok3);ok('keluarga bisa tautkan 5 perangkat',r.success&&r.devices.length===5&&r.max_devices===5);
r=await call('POST',{action:'link_device',device_id:'DEVFAM05'},tok3);ok('batas 5 device keluarga ditolak',r.status===400&&r.code==='DEVICE_LIMIT');
r=await call('POST',{action:'unlink_device',device_id:'DEVFAM04'},tok3);ok('unlink perangkat keluarga ok',r.success&&r.device_ids.length===4);
r=await call('POST',{action:'admin_default_device_limit_set',max_devices:4},tok2);ok('default limit admin biasa 403',r.status===403);
r=await call('POST',{action:'admin_default_device_limit_set',max_devices:4},tokD);ok('default limit dev ok',r.success&&r.default_max===4);
r=await call('POST',{action:'admin_default_device_limit_set',max_devices:3},tokD);
r=await call('POST',{action:'admin_device_limit_set',user_id:NID,reset:true},tokD);ok('reset device limit ok',r.success&&r.max_devices===3);
// riwayat perangkat & revoke session (fitur 13)
const tok3b=(await call('POST',{action:'login',username:'baru2',password:'Baru123456'})).token;
r=await call('POST',{action:'device_history'},tok3);ok('device_history muat devices, sessions, events',r.success&&r.devices.some(d=>d.device_id==='DEVFAM04'&&!d.linked_now)&&r.sessions.length>=2&&Array.isArray(r.events));
const otherSess=r.sessions.find(s=>!s.is_current&&s.state==='active');
r=await call('POST',{action:'revoke_session',session_id:otherSess.id},tok3);ok('revoke_session keluarkan sesi lain',r.success&&!r.revoked_current);
r=await call('POST',{action:'me'},tok3b);ok('token sesi yg dikeluarkan ditolak 401',r.status===401&&r.code==='SESSION_REVOKED');
r=await call('POST',{action:'update_avatar',avatar:''},tok3);ok('hapus avatar (kosong) ok',r.success);
r=await call('POST',{action:'admin_maintenance_set',on:true,block:true,title:'Upgrade Server',text:'Sedang upgrade database',to:new Date(Date.now()+36e5).toISOString()},tok2);ok('maintenance blokir set',r.success&&r.maintenance.block===true);
r=await call('POST',{action:'app_notice'});ok('app_notice blokir aktif untuk publik',r.maintenance&&r.maintenance.block===true&&r.maintenance.title==='Upgrade Server'&&r.exempt===false);
r=await call('POST',{action:'app_notice'},tok2);ok('app_notice admin = exempt',r.exempt===true);
r=await call('POST',{action:'app_notice'},tok3);ok('app_notice user biasa tidak exempt',r.exempt===false);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('login user biasa 503 saat blokir',r.status===503&&r.code==='MAINTENANCE');
r=await call('POST',{action:'login',username:'fitur',password:'Fitur12345'});ok('login admin tetap boleh saat blokir',r.success&&!!r.token);
r=await call('POST',{action:'admin_maintenance_set',on:true,block:false,text:'Hanya banner'},tok2);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('banner saja tidak memblokir login',r.success);
r=await call('POST',{action:'admin_maintenance_set',on:false,text:''},tok2);
r=await call('POST',{action:'admin_maintenance_set',on:true,block:true,portal:false,text:'Hanya userscript',to:new Date(Date.now()+36e5).toISOString()},tok2);
r=await call('POST',{action:'app_notice'});ok('app_notice: portal tetap terbuka',r.maintenance.block===true&&r.maintenance.portal===false&&typeof r.server_now==='number'&&Math.abs(r.server_now-Date.now())<5000);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('login portal tetap boleh (portal terbuka)',r.success);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456',client:'userscript'});ok('login userscript 503 (portal terbuka)',r.status===503&&r.code==='MAINTENANCE');
r=await call('POST',{action:'login',username:'fitur',password:'Fitur12345',client:'userscript'});ok('admin login userscript boleh',r.success);
r=await call('POST',{action:'admin_maintenance_set',on:true,block:true,text:'Selesai',to:new Date(Date.now()-1000).toISOString()},tok2);
r=await call('POST',{action:'app_notice'});ok('lewat waktu selesai = tidak aktif tepat waktu',r.maintenance===null);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456',client:'userscript'});ok('setelah waktu selesai login userscript normal',r.success);
r=await call('POST',{action:'admin_maintenance_set',on:true,block:true,text:'Nanti',from:new Date(Date.now()+36e5).toISOString(),to:new Date(Date.now()+72e5).toISOString()},tok2);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('terjadwal belum mulai: login normal',r.success);
r=await call('POST',{action:'app_notice'});ok('terjadwal: active=false & block=false',r.maintenance&&r.maintenance.active===false&&r.maintenance.block===false);
r=await call('POST',{action:'admin_maintenance_set',on:false,text:''},tok2);
r=await call('POST',{action:'calendar_month',month:'2026-12'},tok3);ok('kalender bulanan',r.success&&r.month==='2026-12'&&r.days_in_month===31&&typeof r.total_porsi==='number');
r=await call('POST',{action:'template_save',name:'Minggu ujian',items:[{sekolah:'A'}]},tok3);ok('template simpan',r.success&&r.templates.length===1);
const tid=r.template&&r.template.id;
r=await call('POST',{action:'templates_list'},tok3);ok('template list',r.success&&r.templates.length===1);
r=await call('POST',{action:'template_delete',id:tid},tok3);ok('template hapus',r.success&&r.templates.length===0);
r=await call('POST',{action:'template_save',name:''},tok3);ok('template tanpa nama ditolak',r.status===400);
r=await call('POST',{action:'telegram_get'},tok3);ok('telegram_get',r.success&&r.linked===false);
r=await call('POST',{action:'telegram_link',chat_id:'12345678'},tok3);ok('telegram_link tanpa token = 503',r.status===503);
r=await call('POST',{action:'prefs_set',weekly:true,email:true},tok3);ok('prefs weekly',r.success&&r.prefs.weekly===true);
r=await call('POST',{action:'admin_view_as',username:'baru2'},tok2);ok('view_as baca-saja',r.success&&r.readonly===true&&r.user.username==='baru2');
r=await call('POST',{action:'admin_view_as',username:'baru2'},tok3);ok('view_as ditolak untuk user',r.status===403);
r=await call('POST',{action:'admin_ai_quality'},tok2);ok('kualitas AI',r.success&&Array.isArray(r.per_day));

/* ---- integritas & versi minimum ---- */
const {hashBody,normalizeBody,semverCmp}=await import('../api/_lib/integrity.js');
ok('semver bandingkan',semverCmp('3.10.0','3.9.3')>0&&semverCmp('2.0.2','3.0')<0&&semverCmp('3.0','3.0.0')===0);
const src1='// ==UserScript==\r\n// @version 3.10.0\r\n// ==/UserScript==\r\nconsole.log(1);  \r\n';
ok('hash tahan CRLF & spasi akhir',hashBody(src1)===hashBody('// ==UserScript==\n// @version 9\n// ==/UserScript==\nconsole.log(1);\n')&&normalizeBody(src1)==='console.log(1);');
const H1=hashBody(src1);
r=await call('POST',{action:'dev_release_register',source:src1+'x'.repeat(1100)},tok2);ok('daftar rilis hanya developer',r.status===403);
r=await call('POST',{action:'dev_policy_set',min_version:'3.0'},tok2);ok('kebijakan hanya developer',r.status===403);
r=await call('POST',{action:'admin_policy_get'},tok2);ok('kebijakan default longgar',r.success&&r.policy.legacy==='allow'&&r.policy.integrity==='log');
/* peran developer untuk tes: ubah 'fitur' sementara */
const fu=T.user_accounts.find(x=>x.username==='fitur');const oldRole=fu.role;fu.role='developer';
r=await call('POST',{action:'dev_policy_set',min_version:'abc'},tok2);ok('versi tidak valid ditolak',r.status===400);
r=await call('POST',{action:'dev_policy_set',min_version:'3.0',legacy:'hold',integrity:'hold',tolerance:2,exempt_devices:['dev-test']},tok2);ok('developer set kebijakan',r.success&&r.policy.min_version==='3.0'&&r.policy.legacy==='hold');
const bigSrc=src1+'y'.repeat(1200);
r=await call('POST',{action:'dev_release_register',source:'// ==UserScript==\n// @version 3.10.0\n// ==/UserScript==\n'+'y'.repeat(1200)},tok2);ok('daftar rilis resmi',r.success&&r.version==='3.10.0');
const HOK=hashBody('// ==UserScript==\n// @version 3.10.0\n// ==/UserScript==\n'+'y'.repeat(1200));
fu.role=oldRole;
const DV='ABCD1234';
r=await call('POST',{action:'client_check',device_id:DV});ok('klien legacy (tanpa versi) di-hold saat legacy=hold',r.blocked===true&&r.reason==='outdated');
r=await call('POST',{action:'client_check',device_id:DV},null,{},undefined,{'x-ms-version':'2.5.0'});ok('versi < minimum ditahan',r.blocked===true);
r=await call('POST',{action:'client_check',device_id:DV},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':HOK});ok('versi baru + hash resmi lolos',r.blocked===false&&r.hash_ok===true);
const bad='f'.repeat(64);
r=await call('POST',{action:'client_check',device_id:DV},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':bad});ok('hash beda #1 masih toleransi',r.blocked===false&&r.hash_ok===false);
r=await call('POST',{action:'client_check',device_id:DV},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':bad});ok('hash beda #2 = hold otomatis',r.blocked===true&&r.reason==='tamper');
r=await call('POST',{action:'client_check',device_id:DV},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':HOK});ok('hash resmi kembali = hold integritas dibersihkan',r.blocked===false);
r=await call('POST',{action:'client_check',device_id:'DEV-TEST'});ok('Device ID pengecualian tidak di-hold',r.blocked===false&&r.exempt===true);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456',client:'userscript',device_id:'ZZZZ9999'});ok('login userscript legacy ditahan (403 CLIENT_HOLD)',r.status===403&&r.code==='CLIENT_HOLD');
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456',client:'userscript',device_id:'ZZZZ9999'},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':HOK});ok('login userscript versi baru lolos',r.success);
r=await call('POST',{action:'login',username:'fitur',password:'Fitur12345',client:'userscript'});ok('admin tidak pernah ditahan login',r.success);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('login portal tidak terpengaruh',r.success);
r=await call('POST',{action:'admin_hold_set',device_id:'MANUAL01',hold:true,reason:'uji'},tok2);ok('admin hold manual',r.success);
r=await call('POST',{action:'client_check',device_id:'MANUAL01'},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':HOK});ok('hold manual ditahan',r.blocked===true&&r.reason==='hold');
r=await call('POST',{action:'admin_hold_set',device_id:'MANUAL01',hold:false},tok2);r=await call('POST',{action:'client_check',device_id:'MANUAL01'},null,{},undefined,{'x-ms-version':'3.10.0','x-ms-hash':HOK});ok('lepas hold',r.blocked===false);
r=await call('POST',{action:'admin_integrity_list'},tok2);ok('daftar integritas',r.success&&r.clients.length>=3&&r.hashes.length===1&&r.versions['3.10.0']>=1);

/* ---- keamanan login ---- */
ip=210;
for(let i=0;i<5;i++)await call('POST',{action:'login',username:'baru2',password:'salah'+i});
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('lockout per jaringan setelah 5 gagal',r.status===429);
ip=211;
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});ok('orang lain TIDAK bisa mengunci akun korban dari jaringan berbeda',r.success===true);
ip=212;
for(let i=0;i<30;i++){ip=300+i;await call('POST',{action:'login',username:'korban-brute',password:'x'+i})}
ip=400;r=await call('POST',{action:'login',username:'korban-brute',password:'x'});ok('batas per akun menahan brute force terdistribusi',r.status===429);
ip=213;r=await call('POST',{action:'login',username:'tidakada99',password:'Apapun12345'});ok('akun tak ada: pesan generik',r.status===401&&r.code==='AUTH_INVALID');
r=await call('POST',{action:'login',username:'fitur',password:'Fitur12345'});const jw=JSON.parse(Buffer.from(r.token.split('.')[1],'base64url').toString());ok('token admin berumur pendek (<=12 jam)',(jw.exp-jw.iat)<=12*3600+5);
r=await call('POST',{action:'login',username:'baru2',password:'Baru123456'});const jw2=JSON.parse(Buffer.from(r.token.split('.')[1],'base64url').toString());ok('token user tetap panjang',(jw2.exp-jw2.iat)>12*3600);
const rtk=r.refresh_token;const [r1,r2]=await Promise.all([call('POST',{action:'refresh',refresh_token:rtk}),call('POST',{action:'refresh',refresh_token:rtk})]);
ok('refresh token tidak bisa dipakai ganda secara paralel',[r1,r2].filter(x=>x.success).length===1);

/* ---- shortlink ---- */
const {default:goH}=await import('../api/go.js');
const goCall=async(code,headers={})=>{let out={};const res={s:200,h:{},setHeader(k,v){this.h[k]=v},status(c){this.s=c;return this},json(d){out={status:this.s,...d}},send(b){out={status:this.s,body:b,h:this.h}},end(){out={status:this.s,h:this.h}}};await goH({query:{code},headers:{'user-agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 17) AppleWebKit Safari/605','x-forwarded-for':'5.5.5.5',...headers}},res);return out};
r=await call('POST',{action:'link_create',url:'https://example.com/a'},tok3);ok('link_create ditolak non-developer',r.status===403);
r=await call('POST',{action:'link_create',url:'https://example.com/a'},tok2);ok('link_create ditolak admin biasa',r.status===403);
const fu2=T.user_accounts.find(x=>x.username==='fitur');const role2=fu2.role;fu2.role='developer';
r=await call('POST',{action:'link_create',url:'https://example.com/promo?x=1',title:'Promo'},tok2);ok('link acak 4 karakter',r.success&&/^[a-z0-9]{4}$/.test(r.code)&&r.short_url.endsWith('/s/'+r.code));const c1=r.code;
r=await call('POST',{action:'link_create',url:'https://example.com/k',code:'Hemat-26'},tok2);ok('link kustom huruf kecil',r.success&&r.code==='hemat-26');
r=await call('POST',{action:'link_create',url:'https://example.com/k2',code:'hemat-26'},tok2);ok('kode kembar ditolak',r.status===409);
r=await call('POST',{action:'link_create',url:'https://example.com/k',code:'login'},tok2);ok('kode dicadangkan ditolak',r.status===400);
r=await call('POST',{action:'link_create',url:'javascript:alert(1)'},tok2);ok('skema berbahaya ditolak',r.status===400);
r=await call('POST',{action:'link_create',url:'http://localhost:3000/x'},tok2);ok('alamat lokal ditolak',r.status===400);
r=await call('POST',{action:'link_create',url:'https://example.com/k',code:'a b'},tok2);ok('kode kustom tidak valid',r.status===400);
let g=await goCall(c1,{referer:'https://www.google.com/search?q=x','x-vercel-ip-country':'ID'});ok('redirect 302',g.status===302&&g.h.Location==='https://example.com/promo?x=1'&&g.h['Cache-Control']==='no-store');
await goCall(c1,{referer:'https://t.co/abc'});await goCall(c1,{'user-agent':'WhatsApp/2.23 bot'});
g=await goCall('zzzz');ok('kode tak ada = 404',g.status===404);
r=await call('POST',{action:'link_stats',code:c1},tok2);ok('statistik klik (bot dikecualikan)',r.success&&r.total===2&&r.bots===1&&r.unique===1&&r.today===2&&r.referers[0].n>=1&&r.countries.some(x=>x.name==='ID')&&r.devices[0].name==='Ponsel'&&r.series.length===30);
r=await call('POST',{action:'link_update',code:c1,active:false},tok2);g=await goCall(c1);ok('nonaktif = 404',r.success&&g.status===404);
r=await call('POST',{action:'link_update',code:c1,active:true,url:'https://example.com/baru'},tok2);g=await goCall(c1);ok('update URL tujuan',g.status===302&&g.h.Location==='https://example.com/baru');
T.short_links.find(x=>x.code===c1).expires_at=new Date(Date.now()-1000).toISOString();g=await goCall(c1);ok('kedaluwarsa = 410',g.status===410);
r=await call('POST',{action:'link_list'},tok2);ok('daftar link',r.success&&r.links.length===2);
r=await call('POST',{action:'link_delete',code:c1},tok2);r=await call('POST',{action:'link_list'},tok2);ok('hapus link & klik',r.links.length===1&&!T.link_clicks.some(x=>x.code===c1));

/* ===== peran pengguna (developer) ===== */
const keepRole=fu2.role;fu2.role='admin';
r=await call('POST',{action:'dev_set_role',username:'baru2',role:'admin'},tok2);ok('admin tidak boleh mengubah peran (403)',r.status===403);
T.user_accounts.push({id:uuid(),uuid:'777001',username:'bosdev',email:'bos@x.id',password_hash:sha('Bosdev12345'),role:'developer',email_verified:true});
const tokDV=(await call('POST',{action:'login',username:'bosdev',password:'Bosdev12345'})).token;ok('developer login',!!tokDV);
r=await call('POST',{action:'dev_set_role',username:'baru2',role:'superuser'},tokDV);ok('peran tidak valid 400',r.status===400);
r=await call('POST',{action:'dev_set_role',username:'baru2',role:'developer'},tokDV);ok('tidak bisa membuat developer lewat API',r.status===400);
r=await call('POST',{action:'dev_set_role',username:'bosdev',role:'user'},tokDV);ok('tidak bisa ubah peran sendiri',r.status===400);
r=await call('POST',{action:'dev_set_role',username:'tidakada',role:'admin'},tokDV);ok('pengguna tak ada 404',r.status===404);
r=await call('POST',{action:'dev_set_role',username:'baru2',role:'admin'},tokDV);ok('developer jadikan admin',r.success&&T.user_accounts.find(u=>u.username==='baru2').role==='admin');
ok('sesi target dicabut agar login ulang',T.auth_sessions.filter(x=>String(x.user_id)===String(T.user_accounts.find(u=>u.username==='baru2').id)).every(x=>x.revoked_at));
r=await call('POST',{action:'dev_staff_list'},tokDV);ok('daftar tim memuat admin baru',r.success&&r.staff.some(x=>x.username==='baru2'&&x.role==='admin'&&Array.isArray(x.allow)&&x.allow.includes('tickets')));
r=await call('POST',{action:'dev_set_role',username:'baru2',role:'user'},tokDV);ok('turunkan ke user',r.success&&T.user_accounts.find(u=>u.username==='baru2').role==='user');
T.user_accounts.find(u=>u.username==='bosdev').role='developer';
r=await call('POST',{action:'dev_staff_list'},tok2);ok('daftar tim: admin 403',r.status===403);
fu2.role=keepRole;
fu2.role=role2;

// ---- verifikasi & badge ----
const uB=T.user_accounts.find(u=>u.username==='baru2');
r=await call('POST',{action:'user_verify_set',username:'baru2',verified:true},tok2);ok('verifikasi: non-developer 403',r.status===403);
r=await call('POST',{action:'user_verify_set',username:'baru2',verified:true,note:'tokoh'},tokDV);ok('developer memberi centang biru',r.success&&uB.verified===true&&uB.verified_by==='bosdev');
ok('verifikasi tercatat di audit',T.audit_log.some(a=>a.action==='user_verify'&&a.target==='baru2'));
r=await call('POST',{action:'user_verify_set',username:'baru2',verified:false},tokDV);ok('developer mencabut centang',r.success&&uB.verified===false);
r=await call('POST',{action:'badge_grant',username:'baru2',badge_id:'early'},tok2);ok('badge grant: non-developer 403',r.status===403);
r=await call('POST',{action:'badge_grant',username:'baru2',badge_id:'tidakada'},tokDV);ok('badge tak dikenal 404',r.status===404);
r=await call('POST',{action:'badge_def_save',id:'mvp',name:'MVP Bulan Ini',icon:'🌟',rarity:'epic'},tokDV);ok('developer buat badge kustom manual',r.success&&r.badge.id==='mvp'&&r.badge.quest===null);
r=await call('POST',{action:'badge_def_save',id:'early',name:'x'},tokDV);ok('ID badge bawaan ditolak',r.status===400);
r=await call('POST',{action:'badge_def_save',id:'q9',name:'Quest',quest:{metric:'ngawur',min:1}},tokDV);ok('metrik quest tak dikenal 400',r.status===400);
r=await call('POST',{action:'badge_def_save',id:'dev2',name:'Dua Perangkat',quest:{metric:'devices',min:2},rarity:'rare'},tokDV);ok('badge kustom dengan quest otomatis',r.success&&r.badge.quest.min===2);
r=await call('POST',{action:'badge_grant',username:'fitur',badge_id:'mvp',note:'juara'},tokDV);ok('developer beri badge manual',r.success);
fu2.created_at='2026-11-01T00:00:00Z';
r=await call('POST',{action:'my_badges'},tok2);const mine=r.badges||[];ok('my_badges: badge manual diterima',r.success&&mine.find(b=>b.id==='mvp')?.earned&&mine.find(b=>b.id==='mvp').source==='manual');
ok('quest otomatis: Pengguna Awal didapat, badge email mengikuti status email',mine.find(b=>b.id==='early')?.earned===true&&mine.find(b=>b.id==='email').earned===(fu2.email_verified!==false));
ok('quest belum tercapai memberi progres',mine.find(b=>b.id==='ref5')?.earned===false&&mine.find(b=>b.id==='ref5').progress.min===5);
ok('poin & level dihitung',r.points>=10&&typeof r.level.name==='string');
r=await call('POST',{action:'badge_revoke',username:'fitur',badge_id:'early'},tokDV);ok('developer cabut badge otomatis',r.success);
r=await call('POST',{action:'my_badges'},tok2);ok('badge dicabut tidak diberikan ulang oleh quest',r.badges.find(b=>b.id==='early').earned===false);
r=await call('POST',{action:'badge_user_get',username:'fitur'},tokDV);ok('developer lihat badge pengguna',r.success&&r.user.username==='fitur'&&Array.isArray(r.badges));
r=await call('POST',{action:'badge_def_delete',id:'mvp'},tokDV);ok('hapus badge kustom',r.success&&!T.user_badges.some(b=>b.badge_id==='mvp'));
r=await call('POST',{action:'badge_def_save',id:'dev1',name:'Tautkan Perangkat',icon:'🔌',rarity:'rare',desc:'diubah',quest:{metric:'devices',min:2}},tokDV);ok('developer edit badge bawaan',r.success&&r.badge.name==='Tautkan Perangkat'&&r.badge.quest.min===2);
r=await call('POST',{action:'badge_catalog'},tokDV);ok('katalog memuat override bawaan',r.builtin.find(b=>b.id==='dev1').overridden===true&&r.builtin.find(b=>b.id==='dev1').name==='Tautkan Perangkat');
r=await call('POST',{action:'badge_def_save',id:'early',name:'Pengguna Awal',rarity:'rare',desc:'x',disabled:true},tokDV);ok('badge bawaan bisa dinonaktifkan (syarat tanggal tetap)',r.success&&r.badge.quest.metric==='joined_before'&&r.badge.disabled===true);
r=await call('POST',{action:'my_badges'},tok2);ok('badge nonaktif hilang dari pengguna',!r.badges.some(b=>b.id==='early')&&r.badges.find(b=>b.id==='dev1').name==='Tautkan Perangkat');
r=await call('POST',{action:'badge_def_delete',id:'early'},tokDV);r=await call('POST',{action:'badge_def_delete',id:'dev1'},tokDV);ok('reset badge bawaan',r.success&&r.reset===true);
r=await call('POST',{action:'my_badges'},tok2);ok('setelah reset kembali bawaan',r.badges.find(b=>b.id==='dev1').name==='Perangkat Pertama'&&!!r.badges.find(b=>b.id==='early'));
r=await call('POST',{action:'admin_device_limit_set',user_id:fu2.id,tier:'kustom',max_devices:12,tier_name:'Tim SPPG Raya'},tok2);ok('nama tim kustom: non-developer ditolak',r.status===403||r.status===400);
r=await call('POST',{action:'admin_device_limit_set',user_id:fu2.id,tier:'kustom',max_devices:12,tier_name:'Tim SPPG Raya'},tokDV);ok('developer mengisi nama tim kustom',r.success&&r.tier_name==='Tim SPPG Raya');
r=await call('POST',{action:'admin_device_limit_set',user_id:fu2.id,tier:'tim',max_devices:10,tier_name:'Salah'},tokDV);ok('nama kustom hanya untuk paket Kustom (400)',r.status===400);
r=await call('POST',{action:'admin_device_limits_get'},tokDV);ok('daftar batas memuat nama kustom',r.success&&(r.limits.find(l=>String(l.user_id)===String(fu2.id))||{}).tier_name==='Tim SPPG Raya');
r=await call('POST',{action:'admin_device_limit_set',user_id:fu2.id,reset:true},tokDV);
r=await call('POST',{action:'me'},tok2);ok('me memuat flag verified',r.success&&r.user.verified===false);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
