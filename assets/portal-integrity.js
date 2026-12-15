/* MindHUB Portal — Integritas userscript, versi minimum & hold perangkat */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register;
P.nav.push({id:'integrity',icon:'🛡️',label:'Integritas Userscript',group:'Admin',role:()=>P.isAdmin()});
const card=(t,b)=>`<div class="card" style="margin-bottom:14px"><h3>${t}</h3>${b}</div>`;
const act=(btn,fn,ok)=>P.busy(btn,()=>P.try(async()=>{const d=await fn();if(ok)P.toast(ok,'ok');return d}));
const when=v=>v?new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'short',timeStyle:'short'})+' WIB':'-';
let filter='';
R('integrity',{title:'Integritas Userscript',role:()=>P.isAdmin(),async render(pg,tk){
  const [pol,lst]=await Promise.all([P.capi('admin_policy_get'),P.capi('admin_integrity_list',{filter})]);if(P.stale(tk))return;
  const p=pol.policy,dev=P.isDev(),ro=dev?'':'disabled';
  const dist=Object.entries(lst.versions||{}).sort((a,b)=>b[1]-a[1]).map(([v,n])=>`<span class="pill">${h(v)}: ${n}</span>`).join(' ')||'<span class="mu">Belum ada data.</span>';
  const sel=(id,v,opts)=>`<select class="in" id="${id}" ${ro}>${opts.map(o=>`<option value="${o[0]}" ${o[0]===String(v)?'selected':''}>${o[1]}</option>`).join('')}</select>`;
  pg.innerHTML=
  card('📌 Kebijakan versi & integritas',`<p class="mu" style="margin-bottom:10px">${dev?'Hanya developer yang dapat mengubah. ':'Hanya developer yang dapat mengubah (tampilan baca-saja). '}Developer/admin tidak pernah di-hold otomatis.</p>
   <div class="grid g2"><div><label class="f">Versi minimum userscript</label><input class="in" id="i-min" value="${h(p.min_version)}" placeholder="mis. 3.0 atau 3.10.0" ${ro}></div>
   <div><label class="f">Klien lama tanpa laporan versi</label>${sel('i-leg',p.legacy,[['allow','Izinkan'],['hold','Hold sampai update (semua klien &lt; 3.10)']])}</div>
   <div><label class="f">Pemeriksaan integritas (hash skrip)</label>${sel('i-int',p.integrity,[['off','Mati'],['log','Catat saja (aman)'],['hold','Hold otomatis bila tidak cocok']])}</div>
   <div><label class="f">Toleransi (ketidakcocokan berurutan)</label><input class="in" id="i-tol" type="number" min="1" max="20" value="${p.tolerance}" ${ro}></div></div>
   <label class="f">Pesan untuk pengguna yang di-hold (opsional)</label><input class="in" id="i-msg" maxlength="300" value="${h(p.message||'')}" ${ro}>
   <label class="f">Device ID pengecualian (satu per baris, untuk pengujian)</label><textarea class="in mono" id="i-ex" rows="3" ${ro}>${h((p.exempt_devices||[]).join('\n'))}</textarea>
   ${dev?'<div class="row" style="margin-top:10px"><button class="btn" id="i-sv">Simpan kebijakan</button></div>':''}
   <p class="mu" style="margin-top:8px;font-size:12px">Catatan: userscript lama (2.x dan 3.0–3.9) tidak melaporkan versi, sehingga "Hold" menahan semuanya sampai memperbarui ke versi terbaru.</p>`)+
  card('🧬 Rilis resmi (hash)',`<div style="margin-bottom:8px">${(lst.hashes||[]).map(x=>`<div class="li"><div style="flex:1"><b>v${h(x.version)}</b> <span class="pill ${x.status==='official'?'ok':''}">${h(x.status)}</span><div class="mu mono" style="font-size:11px">${h(x.hash.slice(0,20))}…</div></div>${dev?`<button class="btn g s" data-h="${x.hash}" data-s="${x.status==='revoked'?'official':'revoked'}">${x.status==='revoked'?'Pulihkan':'Cabut'}</button>`:''}</div>`).join('')||'<p class="mu">Belum ada rilis terdaftar.</p>'}</div>
   ${dev?'<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" id="i-reg">Daftarkan rilis dari server</button><button class="btn g" id="i-regb">Daftarkan sebagai beta</button></div>':''}`)+
  card('📊 Versi terpantau',`<div style="display:flex;gap:6px;flex-wrap:wrap">${dist}</div>`)+
  card(`🖥️ Perangkat (${lst.total}, hold ${lst.holds})`,`<div class="row" style="gap:8px;margin-bottom:10px">${[['','Semua'],['hold','Hold'],['mismatch','Hash tidak cocok']].map(f=>`<button class="btn ${filter===f[0]?'':'g'} s" data-f="${f[0]}">${f[1]}</button>`).join('')}</div>`+
   ((lst.clients||[]).map(c=>`<div class="li"><div style="flex:1"><b class="mono">${h(c.device_id)}</b> ${c.hold?'<span class="pill bad">HOLD</span>':''} ${c.exempt?'<span class="pill">pengecualian</span>':''}${c.hash_ok===false?' <span class="pill wa">hash beda ×'+c.mismatch_count+'</span>':''}
     <div class="mu" style="font-size:11px">v${h(c.version||'tidak melapor')} · terakhir ${when(c.last_seen)}${c.hold_reason?' · '+h(c.hold_reason):''}</div></div>
     <button class="btn g s" data-d="${h(c.device_id)}" data-hold="${c.hold?0:1}">${c.hold?'Lepas hold':'Hold'}</button></div>`).join('')||'<p class="mu">Tidak ada data.</p>'));
  if(dev){
    $('#i-sv',pg).onclick=e=>act(e.target,async()=>{await P.capi('dev_policy_set',{min_version:$('#i-min',pg).value.trim(),legacy:$('#i-leg',pg).value,integrity:$('#i-int',pg).value,tolerance:+$('#i-tol',pg).value,message:$('#i-msg',pg).value,exempt_devices:$('#i-ex',pg).value.split(/[\s,]+/).filter(Boolean)});P.render()},'Kebijakan disimpan');
    const reg=(st)=>e=>act(e.target,async()=>{const d=await P.capi('dev_release_register',{status:st});P.toast(d.message,'ok');P.render()});
    $('#i-reg',pg).onclick=reg('official');$('#i-regb',pg).onclick=reg('beta');
    pg.querySelectorAll('[data-h]').forEach(b=>b.onclick=e=>act(e.target,async()=>{await P.capi('dev_release_status',{hash:b.dataset.h,status:b.dataset.s});P.render()}));
  }
  pg.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;P.render()});
  pg.querySelectorAll('[data-d]').forEach(b=>b.onclick=async e=>{const on=b.dataset.hold==='1';if(on&&!(await P.confirm('Hold perangkat '+b.dataset.d+'?')))return;act(e.target,async()=>{await P.capi('admin_hold_set',{device_id:b.dataset.d,hold:on,reason:on?'Di-hold oleh admin.':''});P.render()},on?'Perangkat di-hold':'Hold dilepas')});
}});
})();
