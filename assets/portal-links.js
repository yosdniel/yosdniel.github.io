/* MindHUB Portal — Shortlink (developer): minduniverse.id/s/<kode> */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register;
P.nav.push({id:'links',icon:'🔗',label:'Shortlink',group:'Admin',role:()=>P.isDev()});
const BASE='https://www.minduniverse.id/s/';
const act=(btn,fn,ok)=>P.busy(btn,()=>P.try(async()=>{const d=await fn();if(ok)P.toast(ok,'ok');return d}));
const num=n=>Number(n||0).toLocaleString('id-ID');
const copy=async t=>{try{await navigator.clipboard.writeText(t);P.toast('Tersalin','ok')}catch(e){P.toast(t)}};
const wib=v=>v?new Date(v+':00+07:00').toISOString():undefined;
const lst=(t,a)=>`<div class="card"><h3>${t}</h3>${(a||[]).length?a.map(x=>`<div class="li" style="padding:7px 10px"><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${h(x.name)}</span><b>${num(x.n)}</b></div>`).join(''):'<div class="empty">Belum ada data.</div>'}</div>`;
R('links',{title:'Shortlink',role:()=>P.isDev(),async render(pg,tk){
  const d=await P.capi('link_list');if(P.stale(tk))return;const L=d.links||[];
  P.setSub&&P.setSub('Buat link pendek minduniverse.id/s/… dan pantau statistik kliknya.');
  pg.innerHTML=`<div class="card" style="margin-bottom:14px"><h3>➕ Buat shortlink</h3><div class="grid g2"><div><label class="f">URL tujuan</label><input class="in" id="l-url" placeholder="https://…"></div><div><label class="f">Judul (opsional)</label><input class="in" id="l-ti" maxlength="80"></div>
   <div><label class="f">Kode kustom (kosongkan = acak 4 karakter)</label><div class="row" style="flex-wrap:nowrap"><span class="mu mono" style="font-size:12px;white-space:nowrap">/s/</span><input class="in mono" id="l-code" maxlength="32" placeholder="mis. promo26" style="text-transform:lowercase"></div></div>
   <div><label class="f">Kedaluwarsa (opsional, WIB)</label><input class="in" id="l-exp" type="datetime-local"></div></div>
   <div class="row" style="margin-top:12px"><button class="btn" id="l-go">Buat shortlink</button><button class="btn g" id="l-rnd">🎲 Kode acak</button></div></div>
  <div class="card"><div class="row"><h3 style="margin:0">Daftar link (${L.length})</h3><span class="sp"></span><span class="pill">${num(L.reduce((a,x)=>a+(x.clicks||0),0))} klik</span></div><div style="margin-top:10px">${L.map(l=>{const ex=l.expires_at&&Date.parse(l.expires_at)<Date.now();return `<div class="li" style="flex-wrap:wrap"><div style="flex:1;min-width:220px"><b class="mono" style="color:var(--br)">/s/${h(l.code)}</b> ${l.active?(ex?'<span class="pill wa">kedaluwarsa</span>':'<span class="pill ok">aktif</span>'):'<span class="pill er">nonaktif</span>'}${l.title?` <span class="mu">· ${h(l.title)}</span>`:''}<div class="mu" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:520px;white-space:nowrap">${h(l.target_url)}</div></div><b style="min-width:70px;text-align:right">${num(l.clicks)} klik</b>
   <div class="row" style="gap:6px"><button class="btn g s" data-cp="${h(l.code)}">Salin</button><button class="btn g s" data-st="${h(l.code)}">📊 Statistik</button><button class="btn g s" data-ed="${h(l.code)}">Ubah</button><button class="btn g s" data-tg="${h(l.code)}" data-on="${l.active?1:0}">${l.active?'Nonaktifkan':'Aktifkan'}</button><button class="btn d s" data-dl="${h(l.code)}">Hapus</button></div></div>`}).join('')||'<div class="empty">Belum ada shortlink.</div>'}</div></div>`;
  $('#l-rnd',pg).onclick=()=>{$('#l-code',pg).value=''};
  $('#l-go',pg).onclick=e=>act(e.target,async()=>{const r=await P.capi('link_create',{url:$('#l-url',pg).value.trim(),title:$('#l-ti',pg).value.trim(),code:$('#l-code',pg).value.trim(),expires_at:wib($('#l-exp',pg).value)});await copy(r.short_url);P.toast('Dibuat: '+r.short_url,'ok');P.render()});
  pg.onclick=async e=>{const b=e.target.closest('button');if(!b)return;
   if(b.dataset.cp)return copy(BASE+b.dataset.cp);
   if(b.dataset.st)return stats(b.dataset.st);
   if(b.dataset.ed){const l=L.find(x=>x.code===b.dataset.ed),m=P.modal(`<h2>Ubah /s/${h(l.code)}</h2><label class="f">URL tujuan</label><input class="in" id="e-url" value="${h(l.target_url)}"><label class="f">Judul</label><input class="in" id="e-ti" value="${h(l.title||'')}" maxlength="80"><div class="row" style="margin-top:14px"><button class="btn" id="e-ok">Simpan</button></div>`);
    $('#e-ok',m).onclick=ev=>act(ev.target,async()=>{await P.capi('link_update',{code:l.code,url:$('#e-url',m).value.trim(),title:$('#e-ti',m).value.trim()});P.closeModal();P.render()},'Tersimpan');return}
   if(b.dataset.tg)return act(b,async()=>{await P.capi('link_update',{code:b.dataset.tg,active:b.dataset.on!=='1'});P.render()});
   if(b.dataset.dl){if(!(await P.confirm('Hapus /s/'+b.dataset.dl+'?','Link dan seluruh statistiknya dihapus permanen.','Hapus',true)))return;act(b,async()=>{await P.capi('link_delete',{code:b.dataset.dl});P.render()},'Dihapus')}};
}});
async function stats(code,days){days=days||30;const s=await P.try(()=>P.capi('link_stats',{code,days}));if(!s)return;
  const m=P.modal(`<h2 style="margin-bottom:2px">📊 /s/${h(code)}</h2><div class="mu" style="font-size:12px;margin-bottom:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(s.link.target_url)}</div>
   <div class="row" style="margin-bottom:10px"><div class="seg" id="st-d">${[7,30,90].map(n=>`<button data-n="${n}" class="${n===days?'on':''}">${n}h</button>`).join('')}</div></div>
   <div class="grid g4 keep" style="margin-bottom:10px"><div class="card stat"><small>Klik</small><b>${num(s.total)}</b></div><div class="card stat"><small>Unik</small><b>${num(s.unique)}</b></div><div class="card stat"><small>Hari ini</small><b>${num(s.today)}</b></div><div class="card stat"><small>Bot</small><b>${num(s.bots)}</b></div></div>
   <div class="card" style="margin-bottom:10px"><canvas class="ch" id="st-c"></canvas></div>
   <div class="grid g2">${lst('Sumber',s.referers)}${lst('Negara',s.countries)}${lst('Perangkat',s.devices)}${lst('Browser',s.browsers)}</div>`);
  m.querySelector('.modal')&&(m.querySelector('.modal').style.maxWidth='720px');
  const cv=$('#st-c',m);setTimeout(()=>P.chart(cv,s.series.map(x=>x.day.slice(5)),[{v:s.series.map(x=>x.n),c:'#7c5cf6'}],{type:'line'}),30);
  $('#st-d',m).onclick=e=>{const b=e.target.closest('button');if(b){P.closeModal();stats(code,+b.dataset.n)}}}
})();
