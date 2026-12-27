/* Uji aturan status lisensi per peran: developer (active/disabled/revoked/expired/delete) vs admin (active/hold/disabled). */
process.env.SUPABASE_URL='http://sb.test';process.env.SUPABASE_SERVICE_ROLE_KEY='k';process.env.JWT_SECRET='s3cret-test-0123456789abcdef';process.env.ADMIN_API_KEY='adminkey123';
import crypto from 'node:crypto';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt=(p)=>{const h=b64({alg:'HS256',typ:'JWT'}),pl=b64({...p,exp:Math.floor(Date.now()/1000)+3600});return `${h}.${pl}.`+crypto.createHmac('sha256',process.env.JWT_SECRET).update(`${h}.${pl}`).digest('base64url')};
const ADM='11111111-1111-4111-8111-111111111111',DEV='22222222-2222-4222-8222-222222222222';
const USR='33333333-3333-4333-8333-333333333333';
const T={backups:[{device_id:'DEVU0001',backup_data:{kpm:[1,2]},updated_at:'2026-12-01'},{device_id:'DEVX0002',backup_data:{kpm:[3]},updated_at:'2026-12-02'}],user_accounts:[{id:USR,username:'usr',role:'user',device_ids:['DEVU0001']},{id:ADM,username:'adm',role:'admin'},{id:DEV,username:'dev',role:'developer'}],licenses:[{device_id:'DEVAAAA1',status:'active',exp_date:'2099-01-01'},{device_id:'DEVREV01',status:'revoked',exp_date:'2099-01-01'}],audit_log:[]};
const calls=[];
globalThis.fetch=async(url,o={})=>{url=String(url);if(!url.startsWith('http://sb.test'))throw new Error('net '+url);const u=new URL(url),t=u.pathname.split('/').pop(),m=o.method||'GET';const R=(d,c=200)=>new Response(JSON.stringify(d),{status:c,headers:{'content-type':'application/json'}});
 const tab=T[t];if(!tab)return R([],200);
 const dev=u.searchParams.get('device_id'),id=u.searchParams.get('or');
 let rows=tab;if(dev)rows=tab.filter(r=>r.device_id===dev.replace(/^eq\./,''));
 const cs=u.searchParams.get('device_ids');if(t==='user_accounts'&&cs){const want=JSON.parse(decodeURIComponent(cs.replace(/^cs\./,'')))[0];rows=tab.filter(r=>(r.device_ids||[]).includes(want))}
 if(t==='user_accounts'&&id){const m2=id.match(/id\.eq\.([^,)]+)/);rows=tab.filter(r=>r.id===decodeURIComponent(m2[1]))}
 if(m==='PATCH'){rows.forEach(r=>Object.assign(r,JSON.parse(o.body)));calls.push(['PATCH',rows[0]&&rows[0].device_id]);return R(rows)}
 if(m==='DELETE'){for(const r of rows)tab.splice(tab.indexOf(r),1);calls.push(['DELETE',dev]);return new Response(null,{status:204})}
 if(m==='POST'){const b=JSON.parse(o.body);tab.push(b);return R([b],201)}
 return R(rows)};
const {default:h}=await import('../api/tokopay.js');
const call=async(body,hdr={})=>{let out={};const res={status(c){out.status=c;return this},json(d){out.body=d;return this},end(){return this},setHeader(){}};await h({method:'POST',headers:hdr,body,query:{},socket:{remoteAddress:'1.1.1.1'}},res);return out};
const R=[],ok=(n,c)=>R.push((c?'ok   ':'FAIL ')+n);
const adm={authorization:'Bearer '+jwt({sub:ADM,role:'admin'})},dv={authorization:'Bearer '+jwt({sub:DEV,role:'developer'})},key={'x-admin-key':'adminkey123'};
const sv=(device_id,status,hdr,reason='uji alasan')=>call({action:'save_license',device_id,status,exp_date:'2099-01-01',reason},hdr);
let r;
for(const s of ['active','hold','disabled']){r=await sv('DEVAAAA1',s,adm);ok('admin boleh '+s,r.status===200&&T.licenses[0].status===s)}
for(const s of ['revoked','expired','inactive','banana']){r=await sv('DEVAAAA1',s,adm);ok('admin DITOLAK '+s,r.status===400)}
r=await sv('DEVREV01','active',adm);ok('admin tak bisa membuka lisensi revoked (403)',r.status===403&&T.licenses[1].status==='revoked');
r=await call({action:'delete_license',device_id:'DEVAAAA1'},adm);ok('admin tak boleh hapus (403)',r.status===403&&T.licenses.some(l=>l.device_id==='DEVAAAA1'));
for(const s of ['active','disabled','revoked','expired']){r=await sv('DEVAAAA1',s,dv);ok('developer boleh '+s,r.status===200&&T.licenses[0].status===s)}
ok('expired otomatis bertanggal lampau',T.licenses[0].exp_date<new Date().toISOString().slice(0,10));
r=await sv('DEVAAAA1','hold',dv);ok('developer tidak punya hold (400)',r.status===400);
r=await sv('DEVREV01','active',dv);ok('developer boleh membuka revoked',r.status===200&&T.licenses[1].status==='active');
r=await sv('DEVAAAA1','active',key);ok('kunci admin = developer',r.status===200);
r=await call({action:'delete_license',device_id:'DEVAAAA1'},dv);ok('developer boleh hapus',r.status===200&&!T.licenses.some(l=>l.device_id==='DEVAAAA1'));
r=await sv('DEVAAAA1','disabled',dv,'');ok('tanpa alasan ke status non-aktif ditolak (400)',r.status===400&&/Alasan/.test(r.body.error||''));
r=await sv('DEVAAAA1','active',dv,'');ok('aktifkan tidak butuh alasan',r.status===200);
T.audit_log.length=0;r=await sv('DEVREV01','disabled',dv,'pelanggaran 7');
const au=T.audit_log.find(a=>a.action==='save_license'&&a.target==='DEVREV01');
ok('audit mencatat aktor, dari→ke dan alasan',!!au&&au.actor==='dev'&&au.detail.to==='disabled'&&au.detail.reason==='pelanggaran 7'&&au.detail.from==='active');
const us={authorization:'Bearer '+jwt({sub:USR,role:'user'})};
T.audit_log.length=0;
r=await call({action:'get_backup',device_id:'DEVU0001'},us);ok('user melihat backup miliknya',r.status===200);
r=await call({action:'get_backup',device_id:'DEVX0002'},us);ok('user TIDAK bisa melihat backup orang lain (403)',r.status===403);
r=await call({action:'get_backup',device_id:'DEVX0002'},adm);ok('admin bisa melihat backup semua device',r.status===200);
ok('akses admin ke backup dicatat di audit',T.audit_log.some(a=>a.action==='view_backup'&&a.target==='DEVX0002'));
r=await call({action:'list_backups'},adm);ok('admin melihat daftar backup semua user',r.status===200&&r.body.backups.length===2&&r.body.is_staff===true);
r=await call({action:'list_backups'},us);ok('user tidak mendapat daftar milik orang lain',r.status===200&&!r.body.is_staff&&r.body.backups.every(b=>b.device_id==='DEVU0001'));
T.user_accounts[1].role='user';r=await sv('DEVREV01','hold',adm);ok('admin yang diturunkan langsung ditolak walau JWT lama',r.status===403||r.status===401);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
