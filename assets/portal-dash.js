/* MindHUB Portal v5 — dashboard baru: kartu perangkat, antrean perhatian, aktivitas porsi, alur otomatis,
   aktivitas langsung, insight, status sistem, chat AI mengambang, tema terang/gelap, favorit & kustomisasi widget. */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$;
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const num=n=>Number(n||0).toLocaleString('id-ID');
const WIDGETS=[['agents','Perangkat aktif'],['stats','Ringkasan progres'],['attn','Perlu perhatian'],['perf','Performa porsi'],['flow','Alur otomatis'],['live','Aktivitas langsung'],['insight','Insight'],['security','Keamanan akun'],['quick','Aksi cepat']];
const hidden=()=>ls.get('ms_wd_hidden',[]);
const on=id=>!hidden().includes(id);

document.body.classList.add('m-'+P.mode);
/* ---------- tema ---------- */
function applyTheme(t){if(t==='dark')document.documentElement.setAttribute('data-theme','dark');else document.documentElement.removeAttribute('data-theme');try{localStorage.setItem('ms_theme',t==='dark'?'dark':'')}catch(e){}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==='dark'?'#07080f':'#141a46'}
$('#btn-theme').addEventListener('click',()=>{const d=document.documentElement.getAttribute('data-theme')==='dark';applyTheme(d?'light':'dark');P.cur&&P.render()});

/* ---------- Beranda pengguna (tata letak mengikuti referensi) ---------- */
const tag=l=>l==='danger'?['hi','High']:l==='warn'?['md','Medium']:['lo','Low'];
if(P.mode==='admin')P.pages.overview.title='Dashboard';
const old=P.pages.overview.render;
const spark=(v,c)=>{v=v.length>1?v:[0,0];const mx=Math.max(1,...v),pts=v.map((x,i)=>[Math.round(i*(200/(v.length-1))),Math.round(40-(x/mx)*34)]);const d='M'+pts.map(q=>q.join(' ')).join(' L');return `<svg viewBox="0 0 200 44" preserveAspectRatio="none"><defs><linearGradient id="g${c.slice(1)}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".25"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L200 44 L0 44Z" fill="url(#g${c.slice(1)})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/></svg>`};
P.pages.overview.render=async function(pg,tk){
  if(P.isAdmin())return old.apply(this,arguments);
  const U=P.u,today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}),range=+(sessionStorage.getItem('ms_prd')||7);
  const prev=new Date(Date.parse(today+'T00:00:00Z')-range*864e5).toISOString().slice(0,7),cur=today.slice(0,7);
  const [list,tr,act,ses,notes,cal,calP]=await Promise.all([U.devs(true),P.capi('trial_status').catch(()=>({})),P.capi('activity').catch(()=>({activity:[]})),P.capi('sessions').catch(()=>({sessions:[]})),P.capi('notifications').catch(()=>({notifications:[]})),P.capi('calendar_month').catch(()=>null),prev!==cur?P.capi('calendar_month',{month:prev}).catch(()=>null):Promise.resolve(null)]);
  if(P.stale(tk))return;
  const u=P.user,sc=U.score(u,list,ses.sessions,act.activity),nts=notes.notifications||[];
  const hr=+new Date().toLocaleString('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',hour12:false}),greet=hr<11?'Selamat pagi':hr<15?'Selamat siang':hr<19?'Selamat sore':'Selamat malam';
  const stc=d=>d.status!=='active'?['of','Berakhir']:(!P.isLife(d.exp_date)&&d.days_left!=null&&d.days_left<=7)?['wa','Segera habis']:['on','Aktif'];
  const day=k=>((cal&&cal.days&&cal.days[k])||(calP&&calP.days&&calP.days[k])||{});
  const labels=[],vals=[];for(let i=range-1;i>=0;i--){const k=new Date(Date.parse(today+'T00:00:00Z')-i*864e5).toISOString().slice(0,10);labels.push(k.slice(8)+'/'+k.slice(5,7));vals.push(day(k).porsi||0)}
  const tot=vals.reduce((a,b)=>a+b,0),filled=vals.filter(x=>x>0).length;
  const agents=list.length?list.slice(0,4).map(d=>{const s=stc(d),life=P.isLife(d.exp_date);return `<div class="acd" data-dev="${h(d.device_id)}" style="cursor:pointer"><div class="t"><div class="ico">🖥️</div><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(U.dn(d))}</b><span class="st ${s[0]}">● ${s[1]}</span></div></div><div class="kv"><div>Sisa masa aktif<b>${life?'♾️':(d.days_left==null?'-':d.days_left+' hari')}</b></div><div style="text-align:right">Berlaku<b style="font-size:14px;line-height:1.5">${life?'Lifetime':P.fdate(d.exp_date)}</b></div></div>${s[0]!=='on'?`<a class="btn s" style="margin-top:10px;width:100%" href="/payment.html?device=${encodeURIComponent(d.device_id)}">⚡ Perpanjang</a>`:''}</div>`}).join(''):`<div class="empty" style="grid-column:1/-1">Belum ada perangkat. <button class="btn s" data-go="services">Tautkan perangkat</button></div>`;
  const act1=list.filter(d=>d.status==='active').length,dayN=+today.slice(8);
  const wf=[['🛡️','Skor keamanan akun',sc.s,sc.s+'%'],['🖥️','Slot perangkat terpakai',Math.round(100*list.length/Math.max(1,P.cache.max)),list.length+'/'+P.cache.max],['🔑','Lisensi aktif',list.length?Math.round(100*act1/list.length):0,act1+'/'+list.length],['🗓️','Hari terisi bulan ini',cal?Math.min(100,Math.round(100*cal.hari_terisi/dayN)):0,cal?cal.hari_terisi+'/'+dayN:'-']];
  const trial=tr.eligible?`<div class="card" style="border-color:rgba(14,159,110,.4)"><div class="row"><span style="font-size:22px">🎁</span><div style="flex:1;min-width:200px"><b>Trial gratis 24 jam</b><div class="mu" style="font-size:12px">Khusus pengguna baru, satu kali per akun.</div></div>${list.length>1?`<select class="in" id="tr-dev" style="max-width:220px">${list.map(d=>`<option value="${h(d.device_id)}">${h(U.dn(d))}</option>`).join('')}</select>`:''}<button class="btn" id="tr-go">Mulai trial</button></div></div>`:'';
  const steps=[['Verifikasi email',!!u.email_verified,'profile'],['Tautkan perangkat',list.length>0,'services'],['Aktifkan lisensi',act1>0,'services'],['Amankan akun (skor ≥ 80)',sc.s>=80,'security']],done=steps.filter(x=>x[1]).length;
  const setup=done<steps.length?`<div class="card"><div class="row"><h3 style="margin:0">🚀 Langkah awal</h3><span class="sp"></span><span class="pill">${done}/${steps.length}</span></div><div class="bar" style="margin:10px 0"><i style="width:${Math.round(100*done/steps.length)}%"></i></div><div class="chips">${steps.map(x=>`<button class="chip ${x[1]?'on':''}" data-go="${x[2]}">${x[1]?'✅':'⬜'} ${x[0]}</button>`).join('')}</div></div>`:'';
  const top=list.map(d=>d).sort((a,b)=>(b.days_left||0)-(a.days_left||0))[0];
  const W={
   agents:`<div class="card"><div class="row"><h3 style="margin:0">Perangkat Aktif</h3><span class="sp"></span><a href="#" data-go="services" style="font-size:12px;font-weight:700">Lihat semua</a></div><div class="agrid" style="margin-top:12px">${agents}</div></div>`,
   wf:`<div class="card"><div class="row"><h3 style="margin:0">Ringkasan Progres</h3><span class="sp"></span><a href="#" data-go="security" style="font-size:12px;font-weight:700">Lihat semua</a></div><div style="margin-top:8px">${wf.map(x=>`<div class="wf"><div class="ic">${x[0]}</div><div style="flex:1"><div class="tt"><span>${x[1]}</span><span>${x[3]}</span></div><div class="bar"><i style="width:${Math.max(2,x[2])}%"></i></div></div></div>`).join('')}</div></div>`,
   attn:`<div class="card"><div class="row"><h3 style="margin:0">Perlu Perhatian</h3><span class="sp"></span><a href="#" data-go="notifications" style="font-size:12px;font-weight:700">Lihat semua</a></div><div style="margin-top:6px">${nts.length?nts.slice(0,4).map(n=>{const t=tag(n.level);return `<button class="tq" style="width:100%;text-align:left" data-go="${h(n.view||n.link||'overview')}"><span class="ic">${n.level==='danger'?'❗':n.level==='warn'?'⏳':'✅'}</span><div style="min-width:0"><b style="display:block;font-size:13px">${h(n.title)}</b><span class="mu" style="font-size:12px">${h(n.text||n.body)}</span></div><span class="pr ${t[0]}">${t[1]}</span></button>`}).join(''):'<div class="empty">Semua aman 🎉</div>'}</div></div>`,
   perf:`<div class="card"><div class="row"><h3 style="margin:0">Performa Porsi</h3><span class="sp"></span><select class="dsel" id="prd">${[7,14,30].map(n=>`<option value="${n}" ${n===range?'selected':''}>${n} hari terakhir</option>`).join('')}</select></div>${cal?`<canvas class="ch" id="c-perf" style="margin-top:8px"></canvas><div class="grid g3 keep" style="margin-top:10px"><div><small class="mu">Total porsi</small><b style="display:block;font-size:20px">${num(tot)}</b></div><div><small class="mu">Rata-rata/hari terisi</small><b style="display:block;font-size:20px">${filled?num(Math.round(tot/filled)):0}</b></div><div><small class="mu">Hari terisi</small><b style="display:block;font-size:20px">${filled}</b></div></div>`:'<div class="empty">Data porsi belum tersedia.</div>'}</div>`,
   flow:`<div class="card"><div class="row"><h3 style="margin:0">Alur Otomatis</h3><span class="sp"></span><a href="#" data-go="settings" style="font-size:12px;font-weight:700">Atur</a></div><div class="flow" style="margin-top:12px"><button class="nd" data-go="services"><div class="ic">🧩</div><b>Userscript</b><small>${list.length} perangkat tertaut</small></button><span class="ar">→</span><button class="nd" data-go="backup"><div class="ic">☁️</div><b>Backup Cloud</b><small>Versi & pemulihan</small></button><span class="ar">→</span><button class="nd" data-go="assistant"><div class="ic">✨</div><b>Asisten AI</b><small>Briefing & saran</small></button><span class="ar">→</span><button class="nd" data-go="settings"><div class="ic">🔔</div><b>Notifikasi</b><small>Email · Telegram · mingguan</small></button></div><button class="addauto" data-go="templates">＋ Tambah template jadwal</button></div>`,
   live:`<div class="card"><div class="row"><h3 style="margin:0">Aktivitas Langsung</h3><span class="sp"></span><span class="pill ok">● Live</span></div><div id="live-l" style="margin-top:6px">${liveHtml(act.activity)}</div></div>`,
   insight:`<div class="card"><div class="row"><h3 style="margin:0">Insight</h3><span class="sp"></span><select class="dsel" disabled><option>${range} hari</option></select></div><div class="ins" style="margin-top:12px"><div class="insc"><div class="h"><div class="ic">🖥️</div><div><small>Lisensi terkuat</small><b>${top?h(U.dn(top)):'-'}</b></div></div>${spark(vals,'#7c5cf6')}</div><div class="insc"><div class="h"><div class="ic" style="background:#d1fae5">🏆</div><div><small>Hari terbaik bulan ini</small><b>${bestDay(cal)}</b></div></div>${spark(vals.slice().reverse().reverse(),'#10b981')}</div></div><div class="tipb">✨ ${h(tip(list,sc))}</div></div>`,
   quick:`<div class="card"><h3>Aksi Cepat</h3><div class="chips"><button class="chip" data-go="backup">☁️ Backup</button><button class="chip" data-go="chart">📊 Grafik</button><button class="chip" data-go="calendar">🗓️ Kalender</button><button class="chip" data-go="templates">📋 Template</button><button class="chip" data-go="rewards">🎁 Voucher</button><button class="chip" data-go="history">🧾 Struk</button><button class="chip" data-go="help">💬 Bantuan</button></div></div>`,
   security:`<div class="card"><h3>Keamanan Akun</h3><div class="bar"><i style="width:${sc.s}%"></i></div>${sc.t.length?'<ul style="margin:10px 0 0 18px" class="mu">'+sc.t.map(x=>`<li>${h(x)}</li>`).join('')+'</ul>':'<p class="ok" style="margin-top:10px">Akun Anda terlindungi dengan baik.</p>'}<div style="margin-top:12px"><button class="btn g s" data-go="security">Buka keamanan</button></div></div>`
  };
  pg.innerHTML=`<div class="grid">${trial}${setup}${on('agents')?W.agents:''}
   ${(on('stats')||on('attn')||on('perf'))?`<div class="g3x">${on('stats')?W.wf:''}${on('attn')?W.attn:''}${on('perf')?W.perf:''}</div>`:''}
   <div class="g2x">${on('flow')?W.flow:'<div></div>'}<div id="chat-slot"></div></div>
   ${(on('live')||on('insight'))?`<div class="g2x" style="grid-template-columns:1fr 1.4fr">${on('live')?W.live:''}${on('insight')?W.insight:''}</div>`:''}
   ${(on('security')||on('quick'))?`<div class="grid g2">${on('security')?W.security:''}${on('quick')?W.quick:''}</div>`:''}</div>`;
  P.setSub(greet+', '+u.username+' — pantau lisensi Anda real-time.');
  if(P.tour)setTimeout(P.tour,600);
  pg.onclick=e=>{const a=e.target.closest('[data-ai]');if(a){sessionStorage.setItem('ms_aiq',a.dataset.ai);return P.go('assistant')}if(e.target.closest('a[href]:not([href="#"])'))return;const d=e.target.closest('[data-dev]');if(d&&!e.target.closest('[data-go]'))return P.go('services');const g=e.target.closest('[data-go]');if(g){e.preventDefault();P.go(g.dataset.go)}};
  const cv=$('#c-perf',pg);if(cv&&vals.length)P.chart(cv,labels,[{v:vals,c:'#7c5cf6'}],{type:'line'});
  const ps=$('#prd',pg);if(ps)ps.onchange=()=>{sessionStorage.setItem('ms_prd',ps.value);P.render()};
  mountChat($('#chat-slot',pg),true);
  const t=$('#tr-go',pg);if(t)t.onclick=()=>P.busy(t,async()=>{const dv=$('#tr-dev',pg)?$('#tr-dev',pg).value:list[0].device_id;await P.try(async()=>{const d=await P.capi('trial_start',{device_id:dv});P.toast(d.message||'Trial aktif','ok');P.cache.devs=null;P.loadBell();P.render()})});
  clearInterval(P._liveT);P._liveT=setInterval(async()=>{if(P.cur!=='overview'||document.hidden)return;const el=$('#live-l');if(!el)return clearInterval(P._liveT);try{const a=await P.capi('activity');el.innerHTML=liveHtml(a.activity)}catch(e){}},30000);
};
P.setSub=t=>{const e=$('#tsub');if(e)e.textContent=t||''};
function liveHtml(a){a=(a||[]).slice(0,6);return a.length?a.map(x=>`<div class="tq"><span class="ic">${P.u.actIcon(x.event)}</span><div><b style="font-size:13px">${h(P.u.actLabel(x.event))}</b><div class="mu" style="font-size:11px">IP ${h(x.ip||'-')}</div></div><span class="mu" style="margin-left:auto;font-size:11px">${P.ago(x.created_at)}</span></div>`).join(''):'<div class="empty">Belum ada aktivitas.</div>'}
function bestDay(c){if(!c||!c.days)return '-';const e=Object.entries(c.days).sort((a,b)=>b[1].porsi-a[1].porsi)[0];return e?e[0].slice(8)+'/'+e[0].slice(5,7)+' · '+num(e[1].porsi)+' porsi':'-'}
function tip(list,sc){if(!list.length)return 'Tip: tautkan perangkat pertama Anda untuk membuka semua fitur.';const soon=list.filter(d=>d.status==='active'&&!P.isLife(d.exp_date)&&d.days_left!=null&&d.days_left<=7)[0];if(soon)return 'Tip: lisensi '+P.u.dn(soon)+' berakhir dalam '+soon.days_left+' hari — perpanjang agar tidak terputus.';if(sc.t.length)return 'Tip: '+sc.t[0]+' untuk menaikkan skor keamanan.';return 'Tip: aktifkan Backup Cloud agar data KPM aman saat berganti perangkat.'}
function customize(){const hd=hidden(),m=P.modal('<h2>Atur widget</h2><p class="mu" style="margin-bottom:8px">Pilih bagian yang tampil di Beranda.</p><div class="cust">'+WIDGETS.map(w=>`<label><input type="checkbox" data-w="${w[0]}" ${hd.includes(w[0])?'':'checked'}> ${h(w[1])}</label>`).join('')+'</div><div class="row" style="margin-top:12px"><button class="btn" id="cu-ok">Simpan</button><button class="btn g" id="cu-rs">Atur ulang</button></div>');
  $('#cu-ok',m).onclick=()=>{ls.set('ms_wd_hidden',[...m.querySelectorAll('[data-w]')].filter(c=>!c.checked).map(c=>c.dataset.w));P.closeModal();P.render()};
  $('#cu-rs',m).onclick=()=>{ls.set('ms_wd_hidden',[]);P.closeModal();P.render()}}

/* ---------- Status sistem (sidebar) ---------- */
function hstat(ms,bad,txt){if(P.mode!=='admin')return;let c=$('#hstat');if(!c){c=document.createElement('span');c.id='hstat';c.className='hstat';const b=$('#btn-pal');b&&b.before(c)}c.className='hstat'+(bad?' bad':'');c.innerHTML='<i></i>'+(ms!=null?ms+' ms':'—')+' · '+txt}
async function ping(){const t=performance.now();try{const d=await P.capi('app_notice');const ms=Math.round(performance.now()-t),mt=d&&d.maintenance&&d.maintenance.active;
  $('#sysv').textContent=ms+' ms';$('#sysdt').className='dt'+(mt||ms>1500?' bad':'');$('#sysm').textContent=mt?'Pemeliharaan aktif':ms>1500?'Respons lambat':'Semua sistem normal';hstat(ms,mt||ms>1500,mt?'Pemeliharaan':ms>1500?'Lambat':'Normal')}catch(e){$('#sysv').textContent='—';$('#sysdt').className='dt bad';$('#sysm').textContent='Tidak terhubung';hstat(null,true,'Offline')}}

/* ---------- Favorit ---------- */
function favs(){return ls.get('ms_fav',[])}
/* ---------- grup menu yang bisa dilipat ---------- */
function applyCollapse(){const nav=$('#nav');if(!nav)return;const col=ls.get('ms_navc',[]);let cur=null,hide=false,n=0;
  [...nav.children].forEach(el=>{if(el.classList.contains('nav-g')){cur=el;n=0;hide=!el.classList.contains('fv')&&col.includes(el.textContent.replace(/[▾▸]\s*/,''));if(!el.classList.contains('fv')){el.dataset.g=el.dataset.g||el.textContent;el.textContent=(hide?'▸ ':'▾ ')+el.dataset.g}el.classList.toggle('colp',hide)}
   else if(cur&&!cur.classList.contains('fv')){const act=P.cur&&el.dataset.p===P.cur;if(act&&hide){hide=false;cur.classList.remove('colp');cur.textContent='▾ '+cur.dataset.g;ls.set('ms_navc',col.filter(x=>x!==cur.dataset.g))}el.classList.toggle('hide',hide)}})}
document.addEventListener('click',e=>{const g=e.target.closest('#nav .nav-g');if(!g||g.classList.contains('fv'))return;const name=g.dataset.g||g.textContent.replace(/[▾▸]\s*/,'');let col=ls.get('ms_navc',[]);col=col.includes(name)?col.filter(x=>x!==name):[...col,name];ls.set('ms_navc',col);applyCollapse()});
function paintFav(){const nav=$('#nav');if(!nav||!P.user)return;nav.querySelectorAll('.fv').forEach(e=>e.remove());const f=favs().filter(id=>P.canOpen(id));
  if(f.length){const first=nav.firstChild,box=document.createDocumentFragment(),g=document.createElement('div');g.className='nav-g fv';g.textContent='Favorit';box.appendChild(g);
   f.forEach(id=>{const n=P.nav.find(x=>x.id===id),b=document.createElement('button');b.className='nav fv'+(P.cur===id?' on':'');b.dataset.p=id;b.innerHTML='<span>★</span>'+h(n?n.label:P.pages[id].title);box.appendChild(b)});nav.insertBefore(box,first)}
  let s=$('#fav-b');if(!s){s=document.createElement('button');s.id='fav-b';s.className='fav';s.title='Tandai favorit';$('#top h1').after(s);s.onclick=()=>{const l=favs(),i=l.indexOf(P.cur);if(i>=0)l.splice(i,1);else l.push(P.cur);ls.set('ms_fav',l);paintFav()}}
  s.className='fav'+(favs().includes(P.cur)?' on':'');s.textContent=favs().includes(P.cur)?'★':'☆'}
const rr=P.render;P.render=async function(){P.setSub('');const r=await rr.apply(this,arguments);try{paintFav();applyCollapse();syncFab();if(!$('#tsub').textContent)P.setSub(SUBS[P.cur]||(P.isAdmin()&&P.cur==='overview'?'Pantau bisnis, pembayaran, dan kesehatan sistem.':''))}catch(e){}return r};

/* ---------- Chat AI (inline di Beranda, mengambang di halaman lain) ---------- */
let chatEl=null,fab=null,busy=false;
const CH_HTML='<div class="hd"><span style="font-size:20px">✨</span><div style="flex:1"><b>Asisten AI</b><small>● Online</small></div><button class="ibtn ch-full" title="Buka halaman penuh">⤢</button><button class="ibtn ch-x" aria-label="Tutup">✕</button></div><div class="chbd"><div class="m a">Halo! Saya bisa membantu soal lisensi, backup, dan data Anda. Mau tanya apa?</div></div><div class="qs"><button data-q="Ringkas kondisi akun dan lisensi saya hari ini">Ringkasan hari ini</button><button data-q="Lisensi mana yang akan segera habis?">Cek lisensi</button><button data-q="Bagaimana performa porsi saya minggu ini?">Performa porsi</button></div><form class="ft"><input class="in ch-q" placeholder="Tanya apa saja…" maxlength="500" autocomplete="off"><button class="sd" type="submit" aria-label="Kirim">➤</button></form>';
function wireChat(el,inline){const bd=el.querySelector('.chbd'),q=el.querySelector('.ch-q');
  const add=(c,t)=>{const m=document.createElement('div');m.className='m '+c;m.textContent=t;bd.appendChild(m);bd.scrollTop=1e9;return m};
  const ask=async t=>{t=String(t||'').trim();if(!t||busy)return;busy=true;q.value='';add('u',t);const w=add('a','…');try{const r=await P.askAI(t,null,null,x=>{w.textContent=x});w.textContent=(typeof r==='string'?r:r&&r.text)||w.textContent}catch(er){w.textContent='Maaf, AI belum bisa menjawab: '+(er.message||'coba lagi nanti.')}busy=false};
  el.querySelector('.ft').onsubmit=e=>{e.preventDefault();ask(q.value)};el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>ask(b.dataset.q));
  el.querySelector('.ch-full').onclick=()=>{el.classList.add('hide');P.go('assistant')};
  const x=el.querySelector('.ch-x');if(inline)x.style.display='none';else x.onclick=()=>el.classList.add('hide')}
function mountChat(slot,inline){if(!slot)return;const el=document.createElement('div');el.className='chat inl';el.innerHTML=CH_HTML;slot.appendChild(el);wireChat(el,true)}
P.mountChat=mountChat;
function openChat(){if(!chatEl){chatEl=document.createElement('div');chatEl.className='chat hide';chatEl.innerHTML=CH_HTML;document.body.appendChild(chatEl);wireChat(chatEl,false)}chatEl.classList.remove('hide');setTimeout(()=>chatEl.querySelector('.ch-q').focus(),50)}
function syncFab(){if(!fab)return;const inl=P.cur==='overview';fab.classList.toggle('hide',inl);if(inl&&chatEl)chatEl.classList.add('hide')}
function mountFab(){if(fab||!P.user)return;fab=document.createElement('button');fab.className='fab';fab.setAttribute('aria-label','Tanya AI');fab.textContent='✨';fab.onclick=()=>chatEl&&!chatEl.classList.contains('hide')?chatEl.classList.add('hide'):openChat();document.body.appendChild(fab);syncFab()}
const SUBS={clients:'Kelola lisensi, masa aktif, dan status perangkat pelanggan.',qris:'Verifikasi pembayaran QRIS dan riwayat transaksi.',audit:'Jejak aksi admin dan peristiwa keamanan.',packages:'Atur paket dan harga langganan.',updater:'Rilis userscript dan pembaruan otomatis.',devset:'Metode pembayaran, referral, pemeliharaan, dan flag fitur.',broadcast:'Kirim pengumuman ke segmen pengguna.',analytics:'Pendapatan, funnel trial, dan risiko churn.',promos:'Kode promo dan voucher diskon.',health:'Galat klien, kinerja API, dan status layanan.',usersearch:'Cari pengguna, perangkat, dan riwayatnya.',tickets:'Antrean tiket bantuan, SLA, dan penugasan.',autopilot:'Pemindaian otomatis dan rekomendasi tindakan.',links:'Link pendek minduniverse.id/s/… dan statistik klik.',services:'Tautkan dan kelola perangkat serta lisensi Anda.',backup:'Versi backup cloud dan pemulihan data KPM.',chart:'Grafik porsi harian per perangkat.',assistant:'Tanya apa saja ke Mindspace AI.',help:'Pusat bantuan, FAQ, dan tiket dukungan.',security:'Sesi, password, dan keamanan akun.',profile:'Data akun dan foto profil.',calendar:'Kalender porsi bulanan.',templates:'Template jadwal yang bisa dipakai ulang.',settings:'Notifikasi dan preferensi.',integrity:'Versi minimum, hash rilis, dan hold perangkat.'};
const wait=setInterval(()=>{if(P.user){clearInterval(wait);mountFab();ping();setInterval(()=>{if(!document.hidden)ping()},60000);paintFav();sidebarUser()}},400);
function sidebarUser(){const u=P.user;$('#sbn').textContent=u.username;$('#sbr').textContent=({developer:'Developer',admin:'Admin',user:'Pengguna'})[u.role]||u.role;P.refreshAv&&P.refreshAv();$('#sbu').onclick=()=>P.go('profile');
  const c=$('#btn-cta');if(P.isAdmin()){c.style.display='none'}else c.onclick=()=>P.go('services')}

/* ---------- Pintasan keyboard ---------- */
const GO=P.mode==='admin'?{o:'overview',c:'clients',t:'tickets',q:'qris',a:'audit',p:'profile'}:{o:'overview',s:'services',b:'backup',c:'chart',a:'assistant',p:'profile',h:'help'};
let gT=0;
document.addEventListener('keydown',e=>{if(!P.user||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&/INPUT|TEXTAREA|SELECT/.test(tg.tagName)||tg.isContentEditable)return;
  if(e.key==='?'){e.preventDefault();const rows=Object.entries(GO).map(([k,v])=>`<div class="li" style="padding:8px 10px"><kbd class="mono">g</kbd> <kbd class="mono">${k}</kbd><span style="flex:1;margin-left:10px">${h((P.pages[v]||{}).title||v)}</span></div>`).join('');P.modal('<h2>Pintasan keyboard</h2><div class="li" style="padding:8px 10px"><kbd class="mono">Ctrl</kbd> <kbd class="mono">K</kbd><span style="flex:1;margin-left:10px">Cari apa saja</span></div><div class="li" style="padding:8px 10px"><kbd class="mono">?</kbd><span style="flex:1;margin-left:10px">Bantuan pintasan ini</span></div>'+rows);return}
  if(e.key==='g'){gT=Date.now();return}
  if(Date.now()-gT<1200&&GO[e.key]&&P.canOpen(GO[e.key])){gT=0;P.go(GO[e.key])}});
})();

/* ===== v6: panel tampilan, drawer notifikasi, pulse strip ===== */
(function(){const P=window.P,$=s=>document.querySelector(s),st={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const ACC=[['sky','#00a6f4'],['pink','#f6339a'],['fuchsia','#e12afb'],['ink','#030712']];
function closeLook(){const l=$('#look');if(l)l.remove()}
function look(){if($('#look')){closeLook();return}
 const R=document.documentElement,acc=R.getAttribute('data-accent')||'sky',dn=document.body.getAttribute('data-density')||'cozy',th=R.getAttribute('data-theme')||'light',fs=R.getAttribute('data-fs')||'normal',hc=R.getAttribute('data-contrast')||'normal';
 const d=document.createElement('div');d.id='look';d.innerHTML=`<h4>Warna aksen</h4><div class="sw">${ACC.map(a=>`<button data-a="${a[0]}" class="${a[0]===acc?'on':''}" style="background:${a[1]}" title="${a[0]}"></button>`).join('')}</div><h4>Tema</h4><div class="seg"><button data-t="light" class="${th!=='dark'?'on':''}">Terang</button><button data-t="dark" class="${th==='dark'?'on':''}">Gelap</button></div><h4>Kepadatan</h4><div class="seg"><button data-d="cozy" class="${dn!=='compact'?'on':''}">Lega</button><button data-d="compact" class="${dn==='compact'?'on':''}">Ringkas</button></div><h4>Ukuran teks</h4><div class="seg"><button data-fs="normal" class="${fs!=='large'?'on':''}">Normal</button><button data-fs="large" class="${fs==='large'?'on':''}">Besar</button></div><h4>Kontras</h4><div class="seg"><button data-hc="normal" class="${hc!=='high'?'on':''}">Standar</button><button data-hc="high" class="${hc==='high'?'on':''}">Tinggi</button></div>`;
 document.body.appendChild(d);
 d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.a){R.setAttribute('data-accent',b.dataset.a);st.set('ms_accent',b.dataset.a)}
  if(b.dataset.t){R.setAttribute('data-theme',b.dataset.t);st.set('ms_theme',b.dataset.t)}
  if(b.dataset.d){document.body.setAttribute('data-density',b.dataset.d);st.set('ms_density',b.dataset.d)}
  if(b.dataset.fs){R.setAttribute('data-fs',b.dataset.fs);st.set('ms_fs',b.dataset.fs)}
  if(b.dataset.hc){R.setAttribute('data-contrast',b.dataset.hc);st.set('ms_contrast',b.dataset.hc)}
  d.querySelectorAll('button').forEach(x=>x.classList.toggle('on',(x.dataset.a&&x.dataset.a===(R.getAttribute('data-accent')||'sky'))||(x.dataset.t&&x.dataset.t===R.getAttribute('data-theme'))||(x.dataset.d&&x.dataset.d===(document.body.getAttribute('data-density')||'cozy'))||(x.dataset.fs&&x.dataset.fs===(R.getAttribute('data-fs')||'normal'))||(x.dataset.hc&&x.dataset.hc===(R.getAttribute('data-contrast')||'normal'))))});
 setTimeout(()=>document.addEventListener('click',function f(e){if(!e.target.closest('#look')&&!e.target.closest('#btn-look')){closeLook();document.removeEventListener('click',f)}}),0)}
const bl=$('#btn-look');if(bl)bl.addEventListener('click',e=>{e.stopPropagation();look()});
/* scrim di belakang drawer notifikasi */
const bell=$('#bell');if(bell){new MutationObserver(()=>{const open=!bell.classList.contains('hide');let s=$('#scrim');if(open&&!s){s=document.createElement('div');s.id='scrim';s.onclick=()=>bell.classList.add('hide');document.body.appendChild(s)}else if(!open&&s)s.remove()}).observe(bell,{attributes:true,attributeFilter:['class']})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeLook();if(bell)bell.classList.add('hide')}});
/* pulse strip di atas setiap halaman */
function pulse(){const tt=$('#top .ttl');if(tt)tt.dataset.ghost='/'+P.mode+'/'+(P.cur||location.pathname.split('/')[2]||'overview')+'  ·  mindhub';const pg=$('#page');if(!pg||!P.user||pg.querySelector(':scope>.pulse'))return;
 const n=new Date(),hr=n.getHours(),g=hr<11?'Selamat pagi':hr<15?'Selamat siang':hr<19?'Selamat sore':'Selamat malam';
 const ok=!/gangguan|bad|down/i.test(($('#sysm')||{}).textContent||'');
 const d=document.createElement('div');d.className='pulse';
 d.innerHTML=`<span><i class="${ok?'':'bad'}"></i>${ok?'Sistem normal':'Perlu dicek'}</span><span>${g}, <b>${(P.user.username||'').replace(/[<>&]/g,'')}</b></span><span class="sp"></span><span>${n.toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'})} · <b id="pclk">${n.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</b> WIB</span><span>Ctrl K cari · ? pintasan</span>`;
 pg.prepend(d)}
setInterval(()=>{const c=$('#pclk');if(c)c.textContent=new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})},20000);
new MutationObserver(pulse).observe($('#page'),{childList:true});
})();

/* ===== v9: set ikon garis tunggal (SVG inline) menggantikan emoji dekoratif di kartu & judul ===== */
(function(){const $=s=>document.querySelector(s);
const P2={ '💰':'<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.5-1.2-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-1.9-.4-2.5-1.2M12 6v2m0 8v2"/>',
'🔑':'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9m-3 3l3 3m-6 0l2 2"/>',
'👥':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M16 4.8a3.5 3.5 0 010 6.4M18 14.8c2 .6 3.2 2.3 3.5 5"/>',
'🎫':'<path d="M3 8a2 2 0 012-2h14a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
'🧾':'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
'⏰':'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M5 4L3 6m16-2l2 2"/>',
'⏳':'<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
'🛡️':'<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
'🛠️':'<path d="M14.5 6.5a4 4 0 005 5L20 12 12 20a2.1 2.1 0 01-3-3l8-8z"/><path d="M5 5l4 4"/>',
'🐢':'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
'🖥️':'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
'🛰️':'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
'🎁':'<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 8 4.5 9 8 12 8zm0 0s2-5 4-3.5S15 8 12 8z"/>',
'💳':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
'✅':'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
'📜':'<path d="M7 3h10a2 2 0 012 2v12a3 3 0 01-3 3H8a3 3 0 01-3-3V5a2 2 0 012-2z"/><path d="M9 8h6M9 12h6"/>',
'📣':'<path d="M4 10v4h3l8 4V6L7 10zM18 9a4 4 0 010 6"/>',
'🏷️':'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
'🔎':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/>',
'🤖':'<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13.5v1m6-1v1M2 13v3m20-3v3"/>',
'☁️':'<path d="M7 18a4.5 4.5 0 01-.5-9A6 6 0 0118 10.5 3.8 3.8 0 0117.5 18z"/>',
'📦':'<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
'📊':'<path d="M4 20V10m6 10V4m6 16v-7m4 7H3"/>',
'⚙️':'<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1m0-12.8l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
'🖥':'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'};
const svg=k=>`<svg class="li-ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P2[k]}</svg>`;
function conv(root){(root||document).querySelectorAll('.ic,.ico').forEach(el=>{if(el.dataset.svg)return;const t=el.textContent.trim().replace(/\uFE0F/g,'');const k=Object.keys(P2).find(x=>x.replace(/\uFE0F/g,'')===t);if(k&&el.children.length===0){el.innerHTML=svg(k);el.dataset.svg='1'}})}
const pg=$('#page');if(pg){new MutationObserver(()=>conv(pg)).observe(pg,{childList:true,subtree:true});conv(pg)}
const st=document.createElement('style');st.textContent='.ic .li-ic,.ico .li-ic{display:block;margin:auto;color:var(--tx)}.ico .li-ic{width:20px;height:20px}.ic,.ico{display:grid!important;place-items:center;filter:none!important}';document.head.appendChild(st);
P.icon=svg;
})();

/* Tur singkat untuk pengguna baru: tampil sekali per perangkat, bisa dilewati. */
P.tour=function(){
  try{if(localStorage.getItem('ms_tour_v1'))return;localStorage.setItem('ms_tour_v1','1')}catch(e){return}
  const step=(ic,t,d)=>'<div class="row" style="gap:12px;align-items:flex-start;margin:10px 0"><span style="font-size:20px">'+ic+'</span><div><b>'+t+'</b><div class="mu" style="font-size:13px">'+d+'</div></div></div>';
  P.modal('<h2 style="margin:0 0 4px">Selamat datang di MindHUB 👋</h2><p class="mu" style="margin:0 0 6px">Tiga hal yang perlu Anda ketahui untuk mulai:</p>'
    +step('🔗','Tautkan perangkat','Buka Layanan Saya lalu tautkan perangkat untuk mengaktifkan lisensi atau trial.')
    +step('⏳','Pantau masa aktif','Beranda menampilkan sisa masa aktif dan pengingat perpanjangan.')
    +step('💬','Cari bantuan','Gunakan Ctrl+K untuk mencari, atau tanya di Forum dan MindAI.')
    +'<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="tour-ok">Mulai</button></div>',
    ()=>{const b=document.getElementById('tour-ok');if(b)b.onclick=()=>P.closeModal()});
};
