/* MindHUB Portal — fitur pengguna: ringkasan mingguan, unduhan, preferensi & ekspor data, tur, banner, leaderboard, saran FAQ */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register;
[['weekly','📅','Ringkasan Mingguan','Utama'],['downloads','⬇️','Pusat Unduhan','Akun'],['devhistory','🖥️','Riwayat Perangkat','Akun'],['settings','🔔','Notifikasi & Data','Akun']].forEach(n=>P.nav.push({id:n[0],icon:n[1],label:n[2],group:n[3]}));
const card=(t,b)=>`<div class="card" style="margin-bottom:14px"><h3>${t}</h3>${b}</div>`;
const num=n=>Number(n||0).toLocaleString('id-ID');
const delta=(a,b)=>{if(!b)return a?'<span class="ok">baru</span>':'<span class="mu">–</span>';const p=Math.round((a-b)/b*100);return `<span class="${p>=0?'ok':'er'}">${p>=0?'▲':'▼'} ${Math.abs(p)}%</span>`};

R('weekly',{title:'Ringkasan Mingguan',async render(pg,tk){
  const d=await P.capi('weekly_summary');if(P.stale(tk))return;const L=d.devices||[];
  const warn=L.filter(x=>x.warn);
  pg.innerHTML=(warn.length?`<div class="note wa" style="margin-bottom:14px">⏰ ${warn.map(x=>`<b>${h(x.sppg_name||x.device_id)}</b> berakhir ${x.days_left===0?'hari ini':x.days_left+' hari lagi'}`).join(' · ')} — <a href="/payment.html" style="text-decoration:underline">Perpanjang</a></div>`:'')+
  (L.length?L.map(x=>`<div class="card" style="margin-bottom:14px"><div class="row"><h3 style="margin:0">${h(x.sppg_name||x.device_id)}</h3><span class="sp"></span><span class="mono mu">${h(x.device_id)}</span></div><div class="grid g3 keep" style="margin-top:10px"><div class="card stat"><small>Porsi 7 hari</small><b>${num(x.this_week.porsi)}</b><small>${delta(x.this_week.porsi,x.last_week.porsi)} vs minggu lalu</small></div><div class="card stat"><small>Hari terisi</small><b>${x.this_week.hari}/7</b></div><div class="card stat"><small>Sisa masa aktif</small><b>${x.days_left===null?'-':(String(x.exp_date).startsWith('2099')?'∞':x.days_left+' hr')}</b></div></div></div>`).join(''):'<div class="card"><div class="empty">Belum ada perangkat tertaut.</div></div>');
}});

R('downloads',{title:'Pusat Unduhan',async render(pg,tk){
  const d=await P.capi('release_info');if(P.stale(tk))return;const L=d.releases||[];
  pg.innerHTML=card('⬇️ Userscript SIPGN',`<div class="row" style="gap:8px;margin-bottom:12px"><a class="btn" href="/autofill/download">Unduh versi terbaru</a></div>`+(L.length?L.map((r,i)=>`<div class="li" style="align-items:flex-start"><div style="flex:1"><b>v${h(r.version)}</b> ${i===0?'<span class="pill ok">terbaru</span>':''}<div class="mu" style="white-space:pre-wrap;margin-top:4px">${h(r.changelog||'—')}</div></div><small class="mu">${r.updated_at?P.fdt(r.updated_at):''}</small></div>`).join(''):'<div class="empty">Belum ada catatan rilis.</div>'));
}});

const DH_EV={login:['🔐','Login'],logout:['🚪','Logout'],logout_all:['🚪','Keluar semua sesi'],login_failed:['⚠️','Login gagal'],device_linked:['🔗','Perangkat ditautkan'],device_unlinked:['✂️','Perangkat dilepas'],session_revoked:['🔒','Sesi dikeluarkan'],device_transferred:['🔁','Perangkat dimigrasi']};
const dhIcon=e=>(DH_EV[e]||['•'])[0],dhLbl=e=>(DH_EV[e]||[0,String(e).replace(/_/g,' ')])[1];
const uaIcon=p=>p&&p.device_type==='Mobile'?'📱':p&&p.device_type==='Tablet'?'📲':'💻';
const stSess=s=>s.is_current?'<span class="pill ok">Sesi ini</span>':s.state==='active'?'<span class="pill in">Aktif</span>':s.state==='revoked'?'<span class="pill">Dikeluarkan</span>':'<span class="pill wa">Kedaluwarsa</span>';
R('devhistory',{title:'Riwayat Perangkat',async render(pg,tk){
  const d=await P.capi('device_history');if(P.stale(tk))return;
  const devs=d.devices||[],sess=d.sessions||[],evs=d.events||[];
  const linkedCnt=devs.filter(x=>x.linked_now).length,actSess=sess.filter(s=>s.state==='active').length;
  pg.innerHTML=`<div class="grid g3 keep" style="margin-bottom:14px"><div class="card stat"><small>Tertaut saat ini</small><b>${linkedCnt}/${d.max_devices||3}</b></div><div class="card stat"><small>Riwayat Device ID</small><b>${devs.length}</b></div><div class="card stat"><small>Sesi aktif</small><b>${actSess}</b></div></div>`+
  card('🔑 Perangkat Userscript (Device ID)',devs.length?devs.map(x=>`<div class="li" style="align-items:flex-start;flex-wrap:wrap"><span style="font-size:20px">${x.linked_now?'🟢':'⚪'}</span><div style="flex:1;min-width:190px"><b>${h(x.label||x.sppg_name||x.device_id)}</b> ${x.linked_now?'<span class="pill ok">Tertaut</span>':'<span class="pill">Pernah ditautkan</span>'} ${x.license_status?P.stBadge(x.license_status,null):''}<div class="mono mu" style="font-size:12px">${h(x.device_id)}${x.sppg_name?' · '+h(x.sppg_name):''}</div><div class="mu" style="font-size:12px">Pertama: ${x.first_seen?P.fdt(x.first_seen):'-'} · Terakhir: ${x.last_seen?P.ago(x.last_seen):'-'}${x.last_ip?' · IP '+h(x.last_ip):''}${x.unlinked_at&&!x.linked_now?' · Dilepas '+P.fdt(x.unlinked_at):''}</div></div>${x.linked_now?'<button class="btn g s" data-go="services">Kelola</button>':''}</div>`).join(''):'<div class="empty">Belum ada perangkat yang tercatat.</div>')+
  card('💻 Riwayat browser & sesi login',sess.length?sess.map(s=>{const u=s.parsed_ua||{};return `<div class="li" style="flex-wrap:wrap"><span style="font-size:20px">${uaIcon(u)}</span><div style="flex:1;min-width:190px"><b>${h(u.browser||'Browser')} · ${h(u.os||'OS')}</b> ${stSess(s)}${s.device_id?` <span class="pill mono">${h(s.device_id)}</span>`:''}<div class="mu" style="font-size:12px">IP ${h(s.ip||'-')} · Login ${P.fdt(s.created_at)} · Aktif ${P.ago(s.last_used_at)}</div></div>${s.state==='active'&&!s.is_current?`<button class="btn d s" data-rev="${h(s.id)}">Keluarkan</button>`:''}</div>`}).join(''):'<div class="empty">Belum ada riwayat sesi.</div>')+
  card('🕘 Linimasa aktivitas perangkat',evs.length?evs.slice(0,25).map(a=>{const u=a.parsed_ua||{};return `<div class="li"><span>${dhIcon(a.event)}</span><div style="flex:1"><b>${h(dhLbl(a.event))}</b>${a.device_id?` <span class="pill mono">${h(a.device_id)}</span>`:''}<div class="mu" style="font-size:12px">${h(u.browser||'')} · ${h(u.os||'')} · IP ${h(a.ip||'-')}</div></div><span class="mu" style="font-size:12px">${P.fdt(a.created_at)}</span></div>`}).join(''):'<div class="empty">Belum ada aktivitas perangkat.</div>');
  pg.onclick=e=>{
    const g=e.target.closest('[data-go]');if(g)return P.go(g.dataset.go);
    const rv=e.target.closest('[data-rev]');
    if(rv)P.busy(rv,async()=>{if(!await P.confirm('Keluarkan sesi?','Perangkat ini akan keluar dan harus login ulang.','Keluarkan',true))return;await P.try(async()=>{await P.capi('revoke_session',{session_id:rv.dataset.rev});P.toast('Sesi dikeluarkan','ok');P.render()})});
  };
}});

R('settings',{title:'Notifikasi & Data',async render(pg,tk){
  const d=await P.capi('prefs_get');if(P.stale(tk))return;const p=d.prefs,T=p.types||{};
  const ck=(id,v,l)=>`<label class="li" style="cursor:pointer"><input type="checkbox" id="${id}" ${v?'checked':''}> <span style="flex:1">${l}</span></label>`;
  pg.innerHTML=card('🔔 Preferensi notifikasi',ck('n-bell',p.bell,'Tampilkan di lonceng portal')+ck('n-email',p.email,'Kirim ke email')+'<div class="mu" style="margin:8px 0 4px">Jenis notifikasi</div>'+ck('n-tk',T.ticket,'Balasan tiket bantuan')+ck('n-an',T.announce,'Pengumuman & pemeliharaan')+ck('n-li',T.license,'Masa aktif lisensi')+'<div style="margin-top:10px"><button class="btn" id="n-save">Simpan</button></div>')+
   card('📦 Ekspor data pribadi','<p class="mu" style="margin-bottom:10px">Unduh salinan profil, perangkat, tiket, transaksi, dan referral Anda (JSON).</p><button class="btn g" id="x-go">⬇ Unduh data saya</button>')+
   card('🧭 Tur portal','<p class="mu" style="margin-bottom:10px">Ulangi pengenalan singkat fitur portal.</p><button class="btn g" id="t-go">Mulai tur</button>');
  $('#n-save',pg).onclick=e=>P.busy(e.target,()=>P.try(async()=>{await P.capi('prefs_set',{email:$('#n-email',pg).checked,bell:$('#n-bell',pg).checked,types:{ticket:$('#n-tk',pg).checked,announce:$('#n-an',pg).checked,license:$('#n-li',pg).checked}});P.toast('Preferensi disimpan','ok')}));
  $('#x-go',pg).onclick=e=>P.busy(e.target,()=>P.try(async()=>{const x=await P.capi('export_my_data'),b=new Blob([JSON.stringify(x,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='data-mindhub-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove()}));
  $('#t-go',pg).onclick=()=>tour(true);
}});

/* ---- Tur interaktif ---- */
const STEPS=[['🏠','Beranda','Ringkasan akun, lisensi, dan aksi cepat ada di sini.'],['🔑','Layanan Saya','Tautkan Device ID dan pantau masa aktif lisensi.'],['☁️','Backup Cloud','Simpan dan pulihkan data userscript antar perangkat.'],['🎁','Voucher & Referral','Klaim voucher dan ajak teman untuk bonus hari.'],['🛟','Pusat Bantuan','Buat tiket atau cari jawaban cepat. Tekan Ctrl+K untuk mencari halaman.']];
function tour(force){let i=0;try{if(!force&&localStorage.getItem('ms_tour'))return}catch(e){}
  const show=()=>{const s=STEPS[i];P.modal(`<div style="text-align:center"><div style="font-size:42px">${s[0]}</div><h2>${h(s[1])}</h2><p class="mu" style="margin:8px 0 16px">${h(s[2])}</p><div class="mu" style="font-size:11px;margin-bottom:10px">${i+1} / ${STEPS.length}</div><div class="row" style="justify-content:center;gap:8px"><button class="btn g" data-t="x">Lewati</button><button class="btn" data-t="n">${i===STEPS.length-1?'Selesai':'Lanjut'}</button></div></div>`,o=>o.addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='x'||i===STEPS.length-1){P.closeModal();try{localStorage.setItem('ms_tour','1')}catch(e){}}else{i++;show()}}))};show()}
P.tour=tour;

/* ---- Mode pemeliharaan: modal layar penuh (blokir) atau banner ---- */
let mTick=null,mOff=0,mAt=null;const sNow=()=>Date.now()+mOff;
P.maintModal=(m,preview)=>{const soft=!!m._soft;const old=$('#ms-mm');if(old)old.remove();clearTimeout(mTick);
 const o=document.createElement('div');o.id='ms-mm';
 o.style.cssText='position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px;background:radial-gradient(900px 500px at 20% 10%,rgba(99,102,241,.35),transparent 60%),radial-gradient(700px 500px at 90% 90%,rgba(6,182,212,.28),transparent 60%),rgba(8,10,24,.95);backdrop-filter:blur(14px);color:#fff';
 const gear='<path d="M19.4 13a7.7 7.7 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.4h-4a.5.5 0 0 0-.5.4l-.4 2.6a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.7 7.7 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .2.3.4.5.4h4c.2 0 .5-.2.5-.4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/>';
 o.innerHTML=`<style>@keyframes mmS{to{transform:rotate(360deg)}}@keyframes mmR{to{transform:rotate(-360deg)}}@keyframes mmH{0%{background-position:-200% 0}100%{background-position:200% 0}}@keyframes mmI{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#ms-mm *{animation:none!important}}</style>
 <div role="alertdialog" aria-modal="true" style="width:min(440px,100%);text-align:center;padding:30px 24px 22px;border-radius:26px;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.18);box-shadow:0 30px 80px rgba(0,0,0,.55);animation:mmI .45s ease both">
 <div style="position:relative;width:96px;height:96px;margin:0 auto 18px"><svg viewBox="0 0 24 24" width="96" height="96" style="position:absolute;inset:0;animation:mmS 9s linear infinite;filter:drop-shadow(0 6px 18px rgba(99,102,241,.7))" fill="#818cf8">${gear}</svg><svg viewBox="0 0 24 24" width="44" height="44" style="position:absolute;right:-10px;bottom:-6px;animation:mmR 6s linear infinite" fill="#22d3ee">${gear}</svg></div>
 <div style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.08em;background:rgba(251,191,36,.18);color:#fcd34d;border:1px solid rgba(251,191,36,.35)">🛠️ ${soft?'INFO PEMELIHARAAN':'PEMELIHARAAN SISTEM'}</div>
 <h2 style="margin:14px 0 8px;font-size:24px;font-weight:800;color:#fff">${h(m.title||'Sedang Pemeliharaan')}</h2><p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:rgba(255,255,255,.8)">${h(m.text)}</p>
 ${m.to?`<div style="margin:0 auto 16px;padding:12px 14px;border-radius:16px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.1)"><div style="font-size:11px;letter-spacing:.06em;color:rgba(255,255,255,.55);margin-bottom:4px">ESTIMASI SELESAI</div><div id="mm-cd" style="font-size:30px;font-weight:800;font-variant-numeric:tabular-nums">--:--:--</div><div style="font-size:12px;color:rgba(255,255,255,.55);margin-top:2px">${h(new Date(m.to).toLocaleString('id-ID',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}))} WIB</div></div>`:''}
 <div style="height:6px;border-radius:99px;margin:0 0 18px;background:linear-gradient(90deg,rgba(255,255,255,.08) 25%,rgba(129,140,248,.9) 50%,rgba(255,255,255,.08) 75%);background-size:200% 100%;animation:mmH 2.2s linear infinite"></div>
 <button class="btn" id="mm-re" style="width:100%;min-height:48px">${preview?'Tutup pratinjau':soft?'Mengerti':'🔄 Cek status sekarang'}</button>
 ${preview||soft?'':'<button class="btn g" id="mm-st" style="width:100%;min-height:46px;margin-top:8px">🔑 Masuk sebagai Admin / Developer</button>'}
 <div style="margin-top:14px;font-size:11px;color:rgba(255,255,255,.4)">Mindspace Studio · Data Anda aman dan tidak terpengaruh.</div></div>`;
 document.body.appendChild(o);document.documentElement.style.overflow='hidden';
 const close=()=>{o.remove();clearTimeout(mTick);document.documentElement.style.overflow=''};
 if(m.to){const t=new Date(m.to).getTime(),cd=$('#mm-cd',o),p=n=>String(n).padStart(2,'0'),tick=()=>{const left=t-sNow(),d=Math.max(0,Math.ceil(left/1000));cd.textContent=d?`${p(Math.floor(d/3600))}:${p(Math.floor(d%3600/60))}:${p(d%60)}`:'Menyelesaikan…';if(left<=0){if(!preview)banner();mTick=setTimeout(tick,3000);return}mTick=setTimeout(tick,1000-(sNow()%1000)+8)};tick()}
 if(soft){o.addEventListener('click',e=>{if(e.target===o)close()});document.addEventListener('keydown',function k(e){if(e.key==='Escape'){close();document.removeEventListener('keydown',k)}})}
 $('#mm-re',o).onclick=async()=>{if(preview||soft)return close();const b=$('#mm-re',o);b.textContent='Memeriksa…';await banner();if($('#ms-mm'))b.textContent='Masih dalam pemeliharaan — cek lagi'};
 const st=$('#mm-st',o);if(st)st.onclick=()=>{P._maintStaff=true;close()};
};
async function banner(){try{const hd={'Content-Type':'application/json'};if(P.tok)hd.Authorization='Bearer '+P.tok;const t0=Date.now();const r=await fetch('https://mindspace-id.vercel.app/api/config',{method:'POST',headers:hd,body:JSON.stringify({action:'app_notice'})}).then(x=>x.json());const m=r.maintenance;let b=$('#ms-mb');
 if(r.server_now)mOff=Number(r.server_now)-(t0+Date.now())/2;clearTimeout(mAt);if(m){const nx=[m.from,m.to].map(x=>x?new Date(x).getTime()-sNow():-1).filter(x=>x>0).sort((a,b)=>a-b)[0];if(nx&&nx<2147483000)mAt=setTimeout(banner,nx+400)}
 if(r.exempt)P._maintStaff=true;
 if(m&&m.block&&m.portal!==false&&!r.exempt&&!(P._maintStaff&&!P.tok)){if(b)b.remove();if(!$('#ms-mm'))P.maintModal(m);return}
 const mo=$('#ms-mm');if(mo){mo.remove();clearTimeout(mTick);document.documentElement.style.overflow=''}
 if(!m||!m.text||m.active===false){if(b)b.remove();return}
 if(!b){b=document.createElement('div');b.id='ms-mb';b.className='ms-mc'}
 {const host=innerWidth>860?$('#side'):null;if(host){if(b.parentNode!==host)host.appendChild(b);b.classList.remove('fl')}else{if(b.parentNode!==document.body)document.body.appendChild(b);b.classList.add('fl')}}
 const sk='ms_mn_'+(m.title||'')+'|'+m.text;try{if(!sessionStorage.getItem(sk)){sessionStorage.setItem(sk,'1');setTimeout(()=>{if(!$('#ms-mm'))P.maintModal({...m,_soft:true})},500)}}catch(e){}
 const f=m.from?new Date(m.from).getTime():0,t=m.to?new Date(m.to).getTime():0,hm=x=>new Date(x).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).replace(':','.')+' WIB',hms=x=>{x=Math.max(0,Math.floor(x/1000));return [x/3600|0,(x%3600)/60|0,x%60].map(v=>String(v).padStart(2,'0')).join(':')};
 const note=m.block&&m.portal===false?'Userscript sedang pemeliharaan, portal tetap bisa dipakai':m.block?'Mode pemeliharaan (akses admin)':m.text;
 clearInterval(P._mcT);const paint=()=>{if(!b.isConnected){clearInterval(P._mcT);return}const n=sNow();let lab='',cd=0,pct=null,sub=note;if(f&&n<f){lab='Dimulai dalam';cd=f-n;sub='Mulai '+hm(f)}else if(t&&n<t){lab='Selesai dalam';cd=t-n;sub='Perkiraan selesai '+hm(t);if(f)pct=Math.min(1,Math.max(0,(n-f)/(t-f)))}
  b.innerHTML='<div class="mc-h"><div class="mc-ic">🛠</div><div class="mc-t"><b>'+h(m.title||'Pemeliharaan')+'</b><small>'+h(sub)+'</small></div></div>'+(cd?'<div class="mc-r"><span>'+lab+'</span><b>'+hms(cd)+'</b></div>':'')+(pct!=null?'<div class="mc-bar"><i style="width:'+(pct*100).toFixed(1)+'%"></i></div>':'')+'<button class="mc-b" type="button">Lihat detail</button>';
  b.querySelector('.mc-b').onclick=()=>P.maintModal({...m,_soft:true})};paint();P._mcT=setInterval(paint,1000)}catch(e){}}
P.checkMaint=banner;

/* ---- Pembungkus halaman: leaderboard referral & saran FAQ ---- */
function wrap(){
  const rw=P.pages.rewards;if(rw&&!rw._x){rw._x=1;const o=rw.render;rw.render=async function(pg,tk){await o.apply(this,arguments);if(P.stale(tk))return;const d=await P.capi('referral_leaderboard').catch(()=>null);if(!d||P.stale(tk))return;const c=document.createElement('div');c.className='card';c.style.marginTop='14px';c.innerHTML='<h3>🏆 Leaderboard referral</h3>'+((d.top||[]).length?d.top.map(t=>`<div class="li"><b style="width:28px">#${t.rank}</b><span style="flex:1">${h(t.name)}${t.me?' <span class="pill ok">Anda</span>':''}</span><b>${t.count}</b></div>`).join('')+`<p class="mu" style="font-size:12px;margin-top:8px">${d.my_rank?'Peringkat Anda #'+d.my_rank+' ('+d.my_count+' ajakan)':'Anda belum punya ajakan berhasil.'}</p>`:'<div class="empty">Belum ada data.</div>');pg.appendChild(c)}}
  const hp=P.pages.help;if(hp&&!hp._x){hp._x=1;const o=hp.render;hp.render=async function(pg,tk){await o.apply(this,arguments);const s=$('#tk-sub',pg);if(!s)return;const box=document.createElement('div');box.className='mu';box.style.cssText='font-size:12px;margin-top:6px';s.parentNode.insertBefore(box,s.nextSibling);const F=P.FAQ||[];s.addEventListener('input',()=>{const w=s.value.toLowerCase().split(/\s+/).filter(x=>x.length>3);if(!w.length){box.innerHTML='';return}const hit=F.map(f=>[f,w.filter(x=>(f[0]+f[1]).toLowerCase().includes(x)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,2);box.innerHTML=hit.length?'💡 Mungkin membantu:'+hit.map(x=>`<details style="margin-top:4px"><summary style="cursor:pointer">${h(x[0][0])}</summary><div style="margin-top:4px">${h(x[0][1])}</div></details>`).join(''):''})}}
}
setTimeout(()=>{wrap();banner();setInterval(banner,60000)},0);
const t0=setInterval(()=>{if(P.user){clearInterval(t0);wrap();setTimeout(()=>tour(false),1500)}},800);
})();
