import crypto from 'crypto';
import nodemailer from 'nodemailer';
process.env.SUPABASE_URL='http://sb.test';process.env.SUPABASE_SERVICE_ROLE_KEY='k';process.env.JWT_SECRET='test-secret-test-secret';
process.env.EMAIL_ID='a@b.c';process.env.EMAIL_PASS='x';
const mails=[];
nodemailer.createTransport=()=>({sendMail:async m=>{mails.push(m);return{messageId:'1',accepted:[m.to],rejected:[]}},close(){}});
// ---- fake PostgREST ----
const T={user_accounts:[],licenses:[],auth_attempts:[],auth_otps:[],auth_sessions:[],auth_activity:[],user_devices:[],releases:[],audit_log:[],ai_memory:[],autopilot_reports:[],ai_usage:[],ai_feedback:[],trials:[],qris_payments:[],transactions:[],packages:[],portion_history:[],backup_versions:[],referrals:[],referral_uses:[],backups:[],support_tickets:[],support_messages:[],support_presence:[]};let seq=1;
const uuid=()=>crypto.randomUUID();
const parse=(url)=>{const u=new URL(url);const t=u.pathname.split('/').pop();const f=[];let order,limit,sel='*';
 for(const [k,v] of u.searchParams){if(k==='select')sel=v;else if(k==='order')order=v;else if(k==='limit')limit=+v;else if(k==='on_conflict'){}else{const i=v.indexOf('.');f.push([k,v.slice(0,i),v.slice(i+1)])}}return{t,f,order,limit,sel}};
const match=(r,[k,op,v])=>{const x=r[k];switch(op){case'eq':return String(x)===v;case'neq':return String(x)!==v;case'is':return v==='null'?x==null:x!=null;case'gt':return x>v;case'gte':return x>=v;case'in':return v.replace(/^\(|\)$/g,'').split(',').map(s=>s.replace(/"/g,'')).includes(String(x));default:return true}};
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
   if(pref.includes('merge-duplicates')){const ex=tab.find(r=>r.user_id===b.user_id&&r.device_id===b.device_id);if(ex){Object.assign(ex,b);out.push(ex);continue}}
   const r={...b};if(!r.id&&t!=='user_devices'){r.id=['auth_otps','auth_sessions','licenses','user_accounts'].includes(t)?uuid():seq++}if(!r.created_at)r.created_at=new Date().toISOString();
   if(t==='user_accounts'){r.device_ids=r.device_ids||[];r.device_id=r.device_id||null}if(t==='auth_otps'){r.attempts=r.attempts||0;r.consumed_at=r.consumed_at||null}if(t==='auth_sessions'){r.revoked_at=null;r.last_used_at=r.created_at}
   tab.push(r);out.push(r)}
  return R(pref.includes('return=representation')?out:null,201)}
 if(m==='PATCH'){rows.forEach(r=>Object.assign(r,body));return R(pref.includes('return=representation')?rows:null,200)}
 if(m==='DELETE'){for(const r of rows)tab.splice(tab.indexOf(r),1);return R(null,204)}
 return R(null,200)};
const {default:h}=await import('../api/config.js');
let ip=1;const call=async(method,body,tok,q={},origin)=>{let out;const hd={'x-forwarded-for':'9.9.9.'+ip};if(tok)hd.authorization='Bearer '+tok;if(origin)hd.origin=origin;const heads={};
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
r=await call('POST',{action:'backup_versions',device_id:'DEVB0001'},tok2);ok('versi backup orang lain 403',r.status===403);
r=await call('POST',{action:'backup_version_get',id:102},tok2);ok('ambil versi orang lain 403',r.status===403);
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
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
