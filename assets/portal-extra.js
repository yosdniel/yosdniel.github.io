/* MindHUB Portal — fitur pengguna: ringkasan mingguan, unduhan, preferensi & ekspor data, tur, banner, leaderboard, saran FAQ */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register;
[['weekly','📅','Ringkasan Mingguan','Utama'],['downloads','⬇️','Pusat Unduhan','Akun'],['settings','🔔','Notifikasi & Data','Akun']].forEach(n=>P.nav.push({id:n[0],icon:n[1],label:n[2],group:n[3]}));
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

R('settings',{title:'Notifikasi & Data',async render(pg,tk){
  const d=await P.capi('prefs_get');if(P.stale(tk))return;const p=d.prefs,T=p.types||{};
  const ck=(id,v,l)=>`<label class="li" style="cursor:pointer"><input type="checkbox" id="${id}" ${v?'checked':''}> <span style="flex:1">${l}</span></label>`;
  pg.innerHTML=card('🔔 Preferensi notifikasi',ck('n-bell',p.bell,'Tampilkan di lonceng portal')+ck('n-email',p.email,'Kirim ke email')+'<div class="mu" style="margin:8px 0 4px">Jenis notifikasi</div>'+ck('n-tk',T.ticket,'Balasan tiket bantuan')+ck('n-an',T.announce,'Pengumuman & pemeliharaan')+ck('n-li',T.license,'Masa aktif lisensi')+'<div style="margin-top:10px"><button class="btn" id="n-save">Simpan</button></div>')+
   card('📦 Ekspor data pribadi','<p class="mu" style="margin-bottom:10px">Unduh salinan profil, perangkat, tiket, transaksi, dan referral Anda (JSON).</p><button class="btn g" id="x-go">⬇ Unduh data saya</button>')+
   card('🖥️ Riwayat perangkat','<div id="dh"><div class="skel"></div></div>')+card('🧭 Tur portal','<p class="mu" style="margin-bottom:10px">Ulangi pengenalan singkat fitur portal.</p><button class="btn g" id="t-go">Mulai tur</button>');
  $('#n-save',pg).onclick=e=>P.busy(e.target,()=>P.try(async()=>{await P.capi('prefs_set',{email:$('#n-email',pg).checked,bell:$('#n-bell',pg).checked,types:{ticket:$('#n-tk',pg).checked,announce:$('#n-an',pg).checked,license:$('#n-li',pg).checked}});P.toast('Preferensi disimpan','ok')}));
  $('#x-go',pg).onclick=e=>P.busy(e.target,()=>P.try(async()=>{const x=await P.capi('export_my_data'),b=new Blob([JSON.stringify(x,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='data-mindhub-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove()}));
  $('#t-go',pg).onclick=()=>tour(true);
  P.capi('device_history').then(d=>{const L=d.history||[],E={device_linked:'🔗 Ditautkan',device_unlinked:'⛓️‍💥 Dilepas',login:'🔑 Login'};$('#dh',pg).innerHTML=L.length?L.slice(0,20).map(x=>`<div class="li"><div style="flex:1"><b>${E[x.event]||h(x.event)}</b> ${x.device_id?'<span class="mono">'+h(x.device_id)+'</span>':''}<div class="mu" style="font-size:11px">${h(x.ip||'')} · ${h(x.ua)}</div></div><small class="mu">${P.fdt(x.at)}</small></div>`).join(''):'<div class="empty">Belum ada riwayat.</div>'}).catch(()=>{$('#dh',pg).innerHTML='<div class="empty">Riwayat tidak tersedia.</div>'});
}});

/* ---- Tur interaktif ---- */
const STEPS=[['🏠','Beranda','Ringkasan akun, lisensi, dan aksi cepat ada di sini.'],['🔑','Layanan Saya','Tautkan Device ID dan pantau masa aktif lisensi.'],['☁️','Backup Cloud','Simpan dan pulihkan data userscript antar perangkat.'],['🎁','Voucher & Referral','Klaim voucher dan ajak teman untuk bonus hari.'],['🛟','Pusat Bantuan','Buat tiket atau cari jawaban cepat. Tekan Ctrl+K untuk mencari halaman.']];
function tour(force){let i=0;try{if(!force&&localStorage.getItem('ms_tour'))return}catch(e){}
  const show=()=>{const s=STEPS[i];P.modal(`<div style="text-align:center"><div style="font-size:42px">${s[0]}</div><h2>${h(s[1])}</h2><p class="mu" style="margin:8px 0 16px">${h(s[2])}</p><div class="mu" style="font-size:11px;margin-bottom:10px">${i+1} / ${STEPS.length}</div><div class="row" style="justify-content:center;gap:8px"><button class="btn g" data-t="x">Lewati</button><button class="btn" data-t="n">${i===STEPS.length-1?'Selesai':'Lanjut'}</button></div></div>`,o=>o.addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;if(b.dataset.t==='x'||i===STEPS.length-1){P.closeModal();try{localStorage.setItem('ms_tour','1')}catch(e){}}else{i++;show()}}))};show()}
P.tour=tour;

/* ---- Banner pemeliharaan ---- */
async function banner(){try{const r=await fetch('https://mindspace-id.vercel.app/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'app_notice'})}).then(x=>x.json());const m=r.maintenance;let b=$('#ms-mb');if(!m||!m.text){if(b)b.remove();return}if(!b){b=document.createElement('div');b.id='ms-mb';b.style.cssText='position:sticky;top:0;z-index:60;background:#b45309;color:#fff;padding:8px 14px;font-size:13px;text-align:center';document.body.prepend(b)}b.textContent='🛠️ '+m.text+(m.active?'':' (terjadwal)')}catch(e){}}

/* ---- Pembungkus halaman: leaderboard referral & saran FAQ ---- */
function wrap(){
  const rw=P.pages.rewards;if(rw&&!rw._x){rw._x=1;const o=rw.render;rw.render=async function(pg,tk){await o.apply(this,arguments);if(P.stale(tk))return;const d=await P.capi('referral_leaderboard').catch(()=>null);if(!d||P.stale(tk))return;const c=document.createElement('div');c.className='card';c.style.marginTop='14px';c.innerHTML='<h3>🏆 Leaderboard referral</h3>'+((d.top||[]).length?d.top.map(t=>`<div class="li"><b style="width:28px">#${t.rank}</b><span style="flex:1">${h(t.name)}${t.me?' <span class="pill ok">Anda</span>':''}</span><b>${t.count}</b></div>`).join('')+`<p class="mu" style="font-size:12px;margin-top:8px">${d.my_rank?'Peringkat Anda #'+d.my_rank+' ('+d.my_count+' ajakan)':'Anda belum punya ajakan berhasil.'}</p>`:'<div class="empty">Belum ada data.</div>');pg.appendChild(c)}}
  const hp=P.pages.help;if(hp&&!hp._x){hp._x=1;const o=hp.render;hp.render=async function(pg,tk){await o.apply(this,arguments);const s=$('#tk-sub',pg);if(!s)return;const box=document.createElement('div');box.className='mu';box.style.cssText='font-size:12px;margin-top:6px';s.parentNode.insertBefore(box,s.nextSibling);const F=P.FAQ||[];s.addEventListener('input',()=>{const w=s.value.toLowerCase().split(/\s+/).filter(x=>x.length>3);if(!w.length){box.innerHTML='';return}const hit=F.map(f=>[f,w.filter(x=>(f[0]+f[1]).toLowerCase().includes(x)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,2);box.innerHTML=hit.length?'💡 Mungkin membantu:'+hit.map(x=>`<details style="margin-top:4px"><summary style="cursor:pointer">${h(x[0][0])}</summary><div style="margin-top:4px">${h(x[0][1])}</div></details>`).join(''):''})}}
}
setTimeout(()=>{wrap();banner();setInterval(banner,300000)},0);
const t0=setInterval(()=>{if(P.user){clearInterval(t0);wrap();setTimeout(()=>tour(false),1500)}},800);
})();
