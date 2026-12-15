/* MindHUB Portal — kalender, template jadwal, Telegram & ringkasan mingguan, lihat-sebagai (admin), kualitas AI */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register;
[['calendar','🗓️','Kalender Porsi','Utama'],['templates','📋','Template Jadwal','Utama']].forEach(n=>P.nav.push({id:n[0],icon:n[1],label:n[2],group:n[3]}));
const card=(t,b)=>`<div class="card" style="margin-bottom:14px"><h3>${t}</h3>${b}</div>`;
const num=n=>Number(n||0).toLocaleString('id-ID');
const act=(btn,fn)=>P.busy(btn,()=>P.try(fn));

/* ---- 11. Kalender ---- */
let cal={month:new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}).slice(0,7),dev:''};
R('calendar',{title:'Kalender Porsi',async render(pg,tk){
  const d=await P.capi('calendar_month',{month:cal.month,device_id:cal.dev||undefined});if(P.stale(tk))return;
  const [Y,M]=d.month.split('-').map(Number),mx=Math.max(1,d.puncak),names=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  let cells='';for(let i=0;i<d.first_dow;i++)cells+='<div></div>';
  for(let k=1;k<=d.days_in_month;k++){const key=d.month+'-'+String(k).padStart(2,'0'),x=d.days[key],a=x?.15+.85*x.porsi/mx:0;
    cells+=`<div title="${key}${x?': '+num(x.porsi)+' porsi, '+x.kpm+' KPM':''}" style="aspect-ratio:1;border-radius:10px;padding:4px;font-size:11px;display:flex;flex-direction:column;justify-content:space-between;border:1px solid var(--bd,#2a2d4a);background:${x?`rgba(99,102,241,${a.toFixed(2)})`:'transparent'}"><b>${k}</b><span style="font-size:10px;text-align:right">${x?num(x.porsi):''}</span></div>`}
  const label=new Date(Date.UTC(Y,M-1,1)).toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'});
  pg.innerHTML=`<div class="card" style="margin-bottom:14px"><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn g s" id="c-p">◀</button><h3 style="margin:0;flex:1;text-align:center">${h(label)}</h3><button class="btn g s" id="c-n">▶</button>${d.devices.length>1?`<select class="in" id="c-d" style="width:auto"><option value="">Semua perangkat</option>${d.devices.map(x=>`<option value="${h(x.device_id)}" ${x.device_id===cal.dev?'selected':''}>${h(x.sppg_name||x.device_id)}</option>`).join('')}</select>`:''}</div>
  <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:12px;text-align:center" class="mu">${names.map(n=>`<small>${n}</small>`).join('')}</div>
  <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:4px">${cells}</div></div>
  <div class="grid g3 keep"><div class="card stat"><small>Total porsi</small><b>${num(d.total_porsi)}</b></div><div class="card stat"><small>Hari terisi</small><b>${d.hari_terisi}</b></div><div class="card stat"><small>Rata-rata/hari</small><b>${num(d.rata_rata)}</b></div></div>
  <div style="margin-top:12px"><button class="btn g" id="c-copy">📋 Salin ringkasan</button></div>`;
  const shift=n=>{const dt=new Date(Date.UTC(Y,M-1+n,1));cal.month=dt.toISOString().slice(0,7);P.render()};
  $('#c-p',pg).onclick=()=>shift(-1);$('#c-n',pg).onclick=()=>shift(1);
  const sel=$('#c-d',pg);if(sel)sel.onchange=()=>{cal.dev=sel.value;P.render()};
  $('#c-copy',pg).onclick=async e=>{const t=`Ringkasan ${label}: ${num(d.total_porsi)} porsi, ${d.hari_terisi} hari terisi, rata-rata ${num(d.rata_rata)}/hari, puncak ${num(d.puncak)}.`;try{await navigator.clipboard.writeText(t);P.toast('Tersalin','ok')}catch(x){P.toast(t)}};
}});

/* ---- 14. Template jadwal ---- */
R('templates',{title:'Template Jadwal',async render(pg,tk){
  const d=await P.capi('templates_list');if(P.stale(tk))return;const L=d.templates||[];
  pg.innerHTML=card('📋 Template tersimpan',(L.length?L.map(t=>`<div class="li"><div style="flex:1"><b>${h(t.name)}</b><div class="mu" style="font-size:12px">${t.items.length} KPM · ${h(t.note||'')} · ${P.fdt(t.updated_at)}</div></div><button class="btn g s" data-dl="${h(t.id)}">⬇ JSON</button><button class="btn g s" data-x="${h(t.id)}">Hapus</button></div>`).join(''):'<div class="empty">Belum ada template.</div>')+'<p class="mu" style="font-size:12px;margin-top:8px">Template tersimpan di server dan bisa dipakai di perangkat mana pun.</p>')+
   card('➕ Simpan template baru',`<label class="f">Nama</label><input class="in" id="t-n" maxlength="60" placeholder="mis. Minggu ujian"><label class="f">Catatan</label><input class="in" id="t-c" maxlength="200"><label class="f">Data (JSON dari ekspor userscript / daftar KPM)</label><textarea class="in mono" id="t-j" rows="5" placeholder='[{"sekolah":"SDN 1","porsiBesar":100}]'></textarea><div style="margin-top:10px"><button class="btn" id="t-s">Simpan</button></div>`);
  $('#t-s',pg).onclick=e=>act(e.target,async()=>{let items;try{items=JSON.parse($('#t-j',pg).value||'[]')}catch(x){throw new Error('JSON tidak valid')}if(!Array.isArray(items))throw new Error('Data harus berupa daftar (array)');await P.capi('template_save',{name:$('#t-n',pg).value,note:$('#t-c',pg).value,items});P.toast('Template disimpan','ok');P.render()});
  pg.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>act(b,async()=>{await P.capi('template_delete',{id:b.dataset.x});P.render()}));
  pg.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>{const t=L.find(x=>x.id===b.dataset.dl),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(t.items,null,2)],{type:'application/json'}));a.download='template-'+t.name.replace(/\W+/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove()});
}});

/* ---- 15/16. Telegram + ringkasan mingguan: ditambahkan ke halaman Notifikasi & Data ---- */
function wrapSettings(){const st=P.pages.settings;if(!st||st._p)return;st._p=1;const o=st.render;
 st.render=async function(pg,tk){await o.apply(this,arguments);if(P.stale(tk))return;
  const [tg,pr]=await Promise.all([P.capi('telegram_get').catch(()=>({available:false})),P.capi('prefs_get').catch(()=>({prefs:{}}))]);if(P.stale(tk))return;
  const c=document.createElement('div');c.className='card';c.style.marginBottom='14px';
  c.innerHTML=`<h3>📬 Ringkasan mingguan & Telegram</h3><label class="li" style="cursor:pointer"><input type="checkbox" id="w-on" ${pr.prefs.weekly?'checked':''}> <span style="flex:1">Kirim ringkasan mingguan (Senin pagi) ke email${tg.linked?' & Telegram':''}</span></label>
  ${tg.available?(tg.linked?`<p class="mu" style="margin:10px 0">Telegram terhubung (${h(tg.chat_hint||'')}). Pengingat masa aktif 7/3/1 hari juga dikirim ke sini.</p><button class="btn g" id="tg-off">Putus Telegram</button>`:`<p class="mu" style="margin:10px 0">Kirim <code>/start</code> ke bot Telegram, lalu masukkan Chat ID Anda (cek lewat @userinfobot).</p><div class="row" style="gap:8px"><input class="in" id="tg-id" placeholder="Chat ID" inputmode="numeric" style="flex:1"><button class="btn" id="tg-on">Hubungkan</button></div>`):'<p class="mu" style="margin-top:10px">Telegram belum diaktifkan oleh developer.</p>'}`;
  const first=pg.firstElementChild;pg.insertBefore(c,first&&first.nextSibling);
  $('#w-on',c).onchange=e=>P.try(async()=>{const p=pr.prefs;await P.capi('prefs_set',{weekly:e.target.checked,email:p.email,bell:p.bell,types:p.types});P.toast('Disimpan','ok')});
  const on=$('#tg-on',c);if(on)on.onclick=e=>act(e.target,async()=>{await P.capi('telegram_link',{chat_id:$('#tg-id',c).value.trim()});P.toast('Telegram terhubung','ok');P.render()});
  const off=$('#tg-off',c);if(off)off.onclick=e=>act(e.target,async()=>{await P.capi('telegram_unlink');P.render()});
 }}

/* ---- 35. Lihat sebagai (baca-saja) & 31. Kualitas AI (admin) ---- */
const userOf=b=>{const t=b.closest('.li');const m=t&&t.textContent.match(/@([A-Za-z0-9_.-]+)/);return m?m[1]:''};
function wrapAdmin(){
 const us=P.pages.usersearch;if(us&&!us._p){us._p=1;const o=us.render;us.render=async function(pg){await o.apply(this,arguments);
  const mo=new MutationObserver(()=>pg.querySelectorAll('[data-ulim]').forEach(b=>{if(pg.querySelector('[data-va="'+(userOf(b))+'"]'))return;const v=document.createElement('button');v.className='btn g s';v.style.cssText='margin:6px 0 0 6px';v.dataset.va=userOf(b);v.textContent='👁 Lihat sebagai';b.after(v)}));mo.observe(pg,{childList:true,subtree:true});
  pg.addEventListener('click',e=>{const b=e.target.closest('[data-va]');if(!b)return;act(b,async()=>{const d=await P.capi('admin_view_as',{username:b.dataset.va});
   P.modal(`<h2>👁 @${h(d.user.username)} <span class="pill">baca-saja</span></h2><p class="mu">${h(d.user.email||'')} · ${h(d.user.role)}</p><h3>Lisensi</h3>${d.licenses.map(l=>`<div class="li"><span class="mono">${h(l.device_id)}</span><span class="mu">${h(l.sppg_name||'')} · ${h(l.exp_date||'-')}</span></div>`).join('')||'<div class="empty">Tidak ada.</div>'}<h3>7 hari terakhir</h3>${d.weekly.map(w=>`<div class="li"><span style="flex:1">${h(w.sppg_name||w.device_id)}</span><b>${num(w.this_week.porsi)} porsi</b></div>`).join('')||'<div class="empty">Tidak ada.</div>'}<h3>Tiket</h3>${d.tickets.map(t=>`<div class="li"><span class="mono">${h(t.code)}</span><span style="flex:1">${h(t.subject)}</span><span class="pill">${h(t.status)}</span></div>`).join('')||'<div class="empty">Tidak ada.</div>'}<p class="mu" style="font-size:11px;margin-top:10px">Aksi ini tercatat di audit log.</p>`)})})}}
 const hp=P.pages.health;if(hp&&!hp._p){hp._p=1;const o=hp.render;hp.render=async function(pg,tk){await o.apply(this,arguments);if(P.stale(tk))return;const d=await P.capi('admin_ai_quality').catch(()=>null);if(!d||P.stale(tk))return;const mx=Math.max(1,...d.per_day.map(x=>x.n)),c=document.createElement('div');c.className='card';c.style.marginTop='14px';
  c.innerHTML=`<h3>🤖 Kualitas & pemakaian AI (7 hari)</h3><div class="grid g3 keep"><div class="card stat"><small>Permintaan</small><b>${num(d.total_requests)}</b></div><div class="card stat"><small>Pengguna aktif</small><b>${d.active_users}</b></div><div class="card stat"><small>Skor jawaban</small><b>${d.feedback.skor===null?'-':d.feedback.skor+'%'}</b></div></div><div style="display:flex;align-items:flex-end;gap:6px;height:90px;margin-top:10px">${d.per_day.map(x=>`<div style="flex:1;text-align:center" title="${x.day}: ${x.n}"><div style="background:var(--ac,#6366f1);height:${Math.max(3,x.n/mx*70)}px;border-radius:4px 4px 0 0"></div><small class="mu" style="font-size:9px">${x.day.slice(8)}</small></div>`).join('')}</div>`;pg.appendChild(c)}}
}
const t0=setInterval(()=>{if(P.user&&P.pages.settings&&P.pages.usersearch){clearInterval(t0);wrapSettings();wrapAdmin()}},400);
})();
