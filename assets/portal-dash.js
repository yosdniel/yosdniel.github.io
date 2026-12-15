/* MindHUB Portal v5 — dashboard baru: kartu perangkat, antrean perhatian, aktivitas porsi, alur otomatis,
   aktivitas langsung, insight, status sistem, chat AI mengambang, tema terang/gelap, favorit & kustomisasi widget. */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$;
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const num=n=>Number(n||0).toLocaleString('id-ID');
const WIDGETS=[['agents','Perangkat aktif'],['stats','Ringkasan angka'],['attn','Perlu perhatian'],['perf','Aktivitas porsi'],['flow','Alur otomatis'],['live','Aktivitas langsung'],['insight','Insight'],['security','Keamanan akun'],['quick','Aksi cepat']];
const hidden=()=>ls.get('ms_wd_hidden',[]);
const on=id=>!hidden().includes(id);

/* ---------- tema ---------- */
function applyTheme(t){if(t==='dark')document.documentElement.setAttribute('data-theme','dark');else document.documentElement.removeAttribute('data-theme');try{localStorage.setItem('ms_theme',t==='dark'?'dark':'')}catch(e){}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'#07080f':'#141a46'}
$('#btn-theme').addEventListener('click',()=>{const d=document.documentElement.getAttribute('data-theme')==='dark';applyTheme(d?'light':'dark');P.cur&&P.render()});

/* ---------- Beranda pengguna ---------- */
const tag=l=>l==='danger'?['hi','High']:l==='warn'?['md','Medium']:['lo','Low'];
const old=P.pages.overview.render;
P.pages.overview.render=async function(pg,tk){
  if(P.isAdmin())return old.apply(this,arguments);
  const U=P.u,today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'});
  const [list,tr,act,ses,notes,cal]=await Promise.all([U.devs(true),P.capi('trial_status').catch(()=>({})),P.capi('activity').catch(()=>({activity:[]})),P.capi('sessions').catch(()=>({sessions:[]})),P.capi('notifications').catch(()=>({notifications:[]})),P.capi('calendar_month').catch(()=>null)]);
  if(P.stale(tk))return;
  const u=P.user,sc=U.score(u,list,ses.sessions,act.activity),nts=notes.notifications||[];
  const best=list.filter(d=>d.status==='active').sort((a,b)=>(b.days_left||0)-(a.days_left||0))[0]||list[0];
  const hr=+new Date().toLocaleString('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',hour12:false}),greet=hr<11?'Selamat pagi':hr<15?'Selamat siang':hr<19?'Selamat sore':'Selamat malam';
  /* kartu perangkat */
  const stc=d=>d.status==='active'?['on','Aktif']:d.status==='expired'?['of','Berakhir']:['wa',String(d.status||'-')];
  const agents=list.length?list.slice(0,8).map(d=>{const s=stc(d),life=P.isLife(d.exp_date),pct=life?100:Math.max(4,Math.min(100,Math.round(100*(d.days_left||0)/30)));return `<div class="acd" data-dev="${h(d.device_id)}" style="cursor:pointer"><div class="t"><div class="ico">🖥️</div><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(U.dn(d))}</b><span class="st ${s[0]}">● ${s[1]}</span></div></div><div class="kv"><div>Sisa<b>${life?'♾️':(d.days_left==null?'-':d.days_left+' hr')}</b></div><div style="text-align:right">Berlaku<b style="font-size:13px">${life?'Lifetime':P.fdate(d.exp_date)}</b></div></div><div class="bar" style="margin-top:10px"><i style="width:${pct}%"></i></div></div>`}).join(''):'<div class="empty" style="grid-column:1/-1">Belum ada perangkat. Tautkan Device ID dari panel userscript.</div>';
  /* aktivitas porsi 7 hari */
  let perf='',labels=[],vals=[];
  if(cal&&cal.days){for(let i=6;i>=0;i--){const dt=new Date(Date.parse(today+'T00:00:00Z')-i*864e5),k=dt.toISOString().slice(0,10);labels.push(k.slice(8)+'/'+k.slice(5,7));vals.push((cal.days[k]||{}).porsi||0)}}
  const wk=vals.reduce((a,b)=>a+b,0);
  const trial=tr.eligible?`<div class="card" style="border-color:rgba(14,159,110,.4)"><h3>🎁 Trial gratis 24 jam</h3><p class="mu" style="margin-bottom:12px">Khusus pengguna baru, satu kali per akun. Coba semua fitur tanpa biaya.</p><div class="row">${list.length>1?`<select class="in" id="tr-dev" style="max-width:240px">${list.map(d=>`<option value="${h(d.device_id)}">${h(U.dn(d))}</option>`).join('')}</select>`:''}<button class="btn" id="tr-go">Mulai trial</button></div></div>`:'';
  const hero=!list.length?`<div class="hero"><div class="mu">${greet}, ${h(u.username)} 👋</div><div class="big">Mulai dengan menautkan perangkat</div><p class="mu" style="margin:8px 0 14px">Tempel Device ID dari panel userscript untuk mengelola lisensi, backup, dan grafik.</p><button class="btn" data-go="services">Tautkan perangkat</button></div>`:
   `<div class="hero"><div class="row"><span class="mu">Lisensi terbaik · ${h(U.dn(best))}</span><span class="sp"></span>${P.stBadge(best.status,best.days_left)}</div><div class="big" style="margin:6px 0">${P.isLife(best.exp_date)?'Lifetime ♾️':h(P.expText(best.exp_date,best.days_left))}</div><div class="mu" style="margin-bottom:14px">${P.isLife(best.exp_date)?'Aktif permanen':'Berlaku sampai '+P.fdate(best.exp_date)}</div><div class="row"><a class="btn" href="/payment.html?device=${encodeURIComponent(best.device_id)}">⚡ Perpanjang</a><button class="btn g" data-go="services">Kelola perangkat</button></div></div>`;
  const W={
   agents:`<div class="card"><div class="row"><h3 style="margin:0">🖥️ Perangkat aktif</h3><span class="sp"></span><button class="btn g s" data-go="services">Lihat semua</button></div><div class="agrid" style="margin-top:12px">${agents}</div></div>`,
   stats:`<div class="grid g4 keep"><div class="card stat"><small>Perangkat</small><b>${list.length}/${P.cache.max}</b></div><div class="card stat"><small>Lisensi aktif</small><b>${list.filter(d=>d.status==='active').length}</b></div><div class="card stat"><small>Skor keamanan</small><b class="${sc.s>=80?'ok':sc.s>=50?'wa':'er'}">${sc.s}</b></div><div class="card stat"><small>Sesi aktif</small><b>${(ses.sessions||[]).length}</b></div></div>`,
   attn:`<div class="card"><div class="row"><h3 style="margin:0">🔔 Perlu perhatian</h3><span class="sp"></span><span class="pill">${nts.length}</span></div><div style="margin-top:8px">${nts.length?nts.slice(0,5).map(n=>{const t=tag(n.level);return `<button class="tq" style="width:100%;text-align:left" data-go="${h(n.view||n.link||'overview')}"><span>${n.level==='danger'?'🔴':n.level==='warn'?'🟠':'🟢'}</span><div style="min-width:0"><b style="display:block;font-size:13px">${h(n.title)}</b><span class="mu" style="font-size:12px">${h(n.text||n.body)}</span></div><span class="pr ${t[0]}">${t[1]}</span></button>`}).join(''):'<div class="empty">Semua aman 🎉</div>'}</div></div>`,
   perf:`<div class="card"><div class="row"><h3 style="margin:0">📈 Aktivitas porsi 7 hari</h3><span class="sp"></span><button class="btn g s" data-go="calendar">Kalender</button></div>${cal?`<canvas class="ch" id="c-perf" style="margin-top:8px"></canvas><div class="grid g3 keep" style="margin-top:10px;text-align:center"><div><small class="mu">Porsi 7 hari</small><b style="display:block;font-size:18px">${num(wk)}</b></div><div><small class="mu">Bulan ini</small><b style="display:block;font-size:18px">${num(cal.total_porsi)}</b></div><div><small class="mu">Hari terisi</small><b style="display:block;font-size:18px">${cal.hari_terisi}</b></div></div>`:'<div class="empty">Data porsi belum tersedia.</div>'}</div>`,
   flow:`<div class="card"><h3>⚙️ Alur otomatis</h3><div class="flow"><button class="nd" data-go="services"><b>🧩 Userscript</b><small>${list.length} perangkat tertaut</small></button><span class="ar">→</span><button class="nd" data-go="backup"><b>☁️ Backup Cloud</b><small>Versi & pemulihan</small></button><span class="ar">→</span><button class="nd" data-go="assistant"><b>✨ Asisten AI</b><small>Briefing & saran</small></button><span class="ar">→</span><button class="nd" data-go="settings"><b>🔔 Notifikasi</b><small>Email, ringkasan mingguan</small></button></div></div>`,
   live:`<div class="card"><div class="row"><h3 style="margin:0">⚡ Aktivitas langsung</h3><span class="sp"></span><span class="pill ok">● Live</span></div><div id="live-l" style="margin-top:8px">${liveHtml(act.activity)}</div></div>`,
   insight:`<div class="card"><h3>💡 Insight</h3><div class="grid g2 keep"><div class="li" style="flex-direction:column;align-items:flex-start"><small class="mu">Hari terbaik bulan ini</small><b>${bestDay(cal)}</b></div><div class="li" style="flex-direction:column;align-items:flex-start"><small class="mu">Rata-rata per hari terisi</small><b>${cal?num(cal.rata_rata):'-'} porsi</b></div></div><p class="mu" style="margin-top:10px;font-size:12px">${tip(list,sc)}</p></div>`,
   security:`<div class="card"><h3>🛡️ Keamanan akun</h3><div class="bar"><i style="width:${sc.s}%"></i></div>${sc.t.length?'<ul style="margin:10px 0 0 18px" class="mu">'+sc.t.map(x=>`<li>${h(x)}</li>`).join('')+'</ul>':'<p class="ok" style="margin-top:10px">Akun Anda terlindungi dengan baik.</p>'}<div style="margin-top:12px"><button class="btn g s" data-go="security">Buka keamanan</button></div></div>`,
   quick:`<div class="card"><h3>⚡ Aksi cepat</h3><div class="chips"><button class="chip" data-go="backup">☁️ Backup</button><button class="chip" data-go="chart">📊 Grafik</button><button class="chip" data-go="calendar">🗓️ Kalender</button><button class="chip" data-go="templates">📋 Template</button><button class="chip" data-go="rewards">🎁 Voucher</button><button class="chip" data-go="history">🧾 Struk</button><button class="chip" data-go="help">💬 Bantuan</button></div></div>`
  };
  const row=(a,b)=>(on(a)||on(b))?`<div class="grid g2">${on(a)?W[a]:''}${on(b)?W[b]:''}</div>`:'';
  pg.innerHTML=`<div class="dh"><div><h2>${greet}, ${h(u.username)} 👋</h2><div class="mu">Pantau perangkat, lisensi, dan aktivitas Anda secara real-time.</div></div><span class="sp"></span><button class="btn g s" id="d-cust">🎛️ Atur widget</button><button class="btn" data-go="services">＋ Tautkan perangkat</button></div>
   <div class="grid">${hero}${trial}
   <div class="card" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="font-size:22px">✨</span><div style="flex:1;min-width:180px"><b>Briefing AI</b><div class="mu" style="font-size:12px">Ringkasan akun, lisensi, dan prioritas hari ini.</div></div><button class="btn s" data-ai="/briefing">Minta briefing</button><button class="btn g s" id="d-chat">💬 Tanya AI</button></div>
   ${on('stats')?W.stats:''}${on('agents')?W.agents:''}${row('attn','perf')}${on('flow')?W.flow:''}${row('live','insight')}${row('security','quick')}</div>`;
  pg.onclick=e=>{const a=e.target.closest('[data-ai]');if(a){sessionStorage.setItem('ms_aiq',a.dataset.ai);return P.go('assistant')}const d=e.target.closest('[data-dev]');if(d)return P.go('services');const g=e.target.closest('[data-go]');if(g)P.go(g.dataset.go)};
  const cv=$('#c-perf',pg);if(cv&&vals.length)P.chart(cv,labels,[{v:vals,c:'#7c5cf6'}],{type:'line'});
  $('#d-chat',pg).onclick=()=>openChat();$('#d-cust',pg).onclick=customize;
  const t=$('#tr-go',pg);if(t)t.onclick=()=>P.busy(t,async()=>{const dv=$('#tr-dev',pg)?$('#tr-dev',pg).value:list[0].device_id;await P.try(async()=>{const d=await P.capi('trial_start',{device_id:dv});P.toast(d.message||'Trial aktif','ok');P.cache.devs=null;P.loadBell();P.render()})});
  clearInterval(P._liveT);P._liveT=setInterval(async()=>{if(P.cur!=='overview'||document.hidden)return;const el=$('#live-l');if(!el)return clearInterval(P._liveT);try{const a=await P.capi('activity');el.innerHTML=liveHtml(a.activity)}catch(e){}},30000);
};
function liveHtml(a){a=(a||[]).slice(0,6);return a.length?a.map(x=>`<div class="tq"><span>${P.u.actIcon(x.event)}</span><div><b style="font-size:13px">${h(P.u.actLabel(x.event))}</b><div class="mu" style="font-size:11px">IP ${h(x.ip||'-')}</div></div><span class="mu" style="margin-left:auto;font-size:11px">${P.ago(x.created_at)}</span></div>`).join(''):'<div class="empty">Belum ada aktivitas.</div>'}
function bestDay(c){if(!c||!c.days)return '-';const e=Object.entries(c.days).sort((a,b)=>b[1].porsi-a[1].porsi)[0];return e?e[0].slice(8)+'/'+e[0].slice(5,7)+' · '+num(e[1].porsi)+' porsi':'-'}
function tip(list,sc){if(!list.length)return 'Tip: tautkan perangkat pertama Anda untuk membuka semua fitur.';const soon=list.filter(d=>d.status==='active'&&!P.isLife(d.exp_date)&&d.days_left!=null&&d.days_left<=7)[0];if(soon)return 'Tip: lisensi '+P.u.dn(soon)+' berakhir dalam '+soon.days_left+' hari — perpanjang agar tidak terputus.';if(sc.t.length)return 'Tip: '+sc.t[0]+' untuk menaikkan skor keamanan.';return 'Tip: aktifkan Backup Cloud agar data KPM aman saat berganti perangkat.'}
function customize(){const hd=hidden(),m=P.modal('<h2>Atur widget</h2><p class="mu" style="margin-bottom:8px">Pilih bagian yang tampil di Beranda.</p><div class="cust">'+WIDGETS.map(w=>`<label><input type="checkbox" data-w="${w[0]}" ${hd.includes(w[0])?'':'checked'}> ${h(w[1])}</label>`).join('')+'</div><div class="row" style="margin-top:12px"><button class="btn" id="cu-ok">Simpan</button><button class="btn g" id="cu-rs">Atur ulang</button></div>');
  $('#cu-ok',m).onclick=()=>{ls.set('ms_wd_hidden',[...m.querySelectorAll('[data-w]')].filter(c=>!c.checked).map(c=>c.dataset.w));P.closeModal();P.render()};
  $('#cu-rs',m).onclick=()=>{ls.set('ms_wd_hidden',[]);P.closeModal();P.render()}}

/* ---------- Status sistem (sidebar) ---------- */
async function ping(){const t=performance.now();try{const d=await P.capi('app_notice');const ms=Math.round(performance.now()-t),mt=d&&d.maintenance&&d.maintenance.active;
  $('#sysv').textContent=ms+' ms';$('#sysdt').className='dt'+(mt||ms>1500?' bad':'');$('#sysm').textContent=mt?'Pemeliharaan aktif':ms>1500?'Respons lambat':'Semua sistem normal'}catch(e){$('#sysv').textContent='—';$('#sysdt').className='dt bad';$('#sysm').textContent='Tidak terhubung'}}

/* ---------- Favorit ---------- */
function favs(){return ls.get('ms_fav',[])}
function paintFav(){const nav=$('#nav');if(!nav||!P.user)return;nav.querySelectorAll('.fv').forEach(e=>e.remove());const f=favs().filter(id=>P.pages[id]&&(!P.pages[id].role||P.pages[id].role()));
  if(f.length){const first=nav.firstChild,box=document.createDocumentFragment(),g=document.createElement('div');g.className='nav-g fv';g.textContent='Favorit';box.appendChild(g);
   f.forEach(id=>{const n=P.nav.find(x=>x.id===id),b=document.createElement('button');b.className='nav fv'+(P.cur===id?' on':'');b.dataset.p=id;b.innerHTML='<span>★</span>'+h(n?n.label:P.pages[id].title);box.appendChild(b)});nav.insertBefore(box,first)}
  let s=$('#fav-b');if(!s){s=document.createElement('button');s.id='fav-b';s.className='fav';s.title='Tandai favorit';$('#top h1').after(s);s.onclick=()=>{const l=favs(),i=l.indexOf(P.cur);if(i>=0)l.splice(i,1);else l.push(P.cur);ls.set('ms_fav',l);paintFav()}}
  s.className='fav'+(favs().includes(P.cur)?' on':'');s.textContent=favs().includes(P.cur)?'★':'☆'}
const rr=P.render;P.render=async function(){const r=await rr.apply(this,arguments);try{paintFav()}catch(e){}return r};

/* ---------- Chat AI mengambang ---------- */
let chatEl=null,fab=null,busy=false;
function openChat(){if(!chatEl)buildChat();chatEl.classList.remove('hide');setTimeout(()=>$('#ch-q').focus(),50)}
function buildChat(){chatEl=document.createElement('div');chatEl.className='chat hide';chatEl.innerHTML='<div class="hd"><span>✨</span>Mindspace AI<span class="sp"></span><button class="ibtn" id="ch-full" title="Buka halaman penuh">⤢</button><button class="ibtn" id="ch-x" aria-label="Tutup">✕</button></div><div class="bd" id="ch-b"><div class="m a">Halo! Saya bisa membantu soal lisensi, backup, dan data Anda. Mau tanya apa?</div></div><form class="ft" id="ch-f"><input class="in" id="ch-q" placeholder="Tanya apa saja…" maxlength="500" autocomplete="off"><button class="btn" type="submit">Kirim</button></form>';document.body.appendChild(chatEl);
  const add=(c,t)=>{const m=document.createElement('div');m.className='m '+c;m.textContent=t;$('#ch-b').appendChild(m);$('#ch-b').scrollTop=1e9;return m};
  $('#ch-x').onclick=()=>chatEl.classList.add('hide');$('#ch-full').onclick=()=>{chatEl.classList.add('hide');P.go('assistant')};
  $('#ch-f').onsubmit=async e=>{e.preventDefault();const q=$('#ch-q').value.trim();if(!q||busy)return;busy=true;$('#ch-q').value='';add('u',q);const w=add('a','…');try{const r=await P.askAI(q,null,null,t=>{w.textContent=t});w.textContent=(typeof r==='string'?r:r&&r.text)||w.textContent}catch(er){w.textContent='Maaf, AI belum bisa menjawab: '+(er.message||'coba lagi nanti.')}busy=false}}
function mountFab(){if(fab||!P.user)return;fab=document.createElement('button');fab.className='fab';fab.setAttribute('aria-label','Tanya AI');fab.textContent='✨';fab.onclick=()=>chatEl&&!chatEl.classList.contains('hide')?chatEl.classList.add('hide'):openChat();document.body.appendChild(fab)}
const wait=setInterval(()=>{if(P.user){clearInterval(wait);mountFab();ping();setInterval(()=>{if(!document.hidden)ping()},60000);paintFav()}},400);
})();
