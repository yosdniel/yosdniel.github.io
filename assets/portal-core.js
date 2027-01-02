/* MindHUB Portal v4 — core: state, API, UI helpers, auth, router */
(function(){
'use strict';
const CAPI='https://mindspace-id.vercel.app/api/config',VAPI='https://mindspace-id.vercel.app/api/tokopay';
const P=window.P={CAPI,VAPI,user:null,tok:'',pages:{},nav:[],cache:{},cur:'',ver:'4.0.0'};
/* Mode halaman: 'login' (/login), 'portal' (/portal, pengguna), 'admin' (/admin, admin & developer) */
P.mode=window.MS_MODE||'portal';
P.nextUrl=()=>{try{const n=new URLSearchParams(location.search).get('next');return n&&/^\/forum(?:[\/#?][^\s]*)?$/.test(n)?n:null}catch(e){return null}};
P.homeFor=role=>/^(admin|developer)$/i.test(role||'')?'/admin':'/portal';
const ADMIN_SHARED=['overview','assistant','profile','security','settings'];
const AGROUP={overview:'Ringkasan',analytics:'Ringkasan',health:'Ringkasan',clients:'Pelanggan',adminbackups:'Pelanggan',usersearch:'Pelanggan',broadcast:'Pelanggan',promos:'Pelanggan',qris:'Keuangan',packages:'Keuangan',tickets:'Dukungan',autopilot:'Operasional',integrity:'Operasional',links:'Operasional',updater:'Operasional',devset:'Operasional',audit:'Operasional',assistant:'Akun',profile:'Akun',security:'Akun',settings:'Akun'};
const AORDER=['Ringkasan','Pelanggan','Keuangan','Dukungan','Operasional','Akun'];
P.canOpen=id=>{const d=P.pages[id];if(!d)return false;if(P.mode==='admin')return ADMIN_SHARED.includes(id)||!!(d.role&&d.role());return !d.role};
P.navFor=()=>{if(P.mode==='admin'){return P.nav.filter(n=>P.canOpen(n.id)).map(n=>({...n,group:AGROUP[n.id]||'Operasional',label:n.id==='overview'?'Dashboard':n.label})).map((n,i)=>[n,i]).sort((a,b)=>AORDER.indexOf(a[0].group)-AORDER.indexOf(b[0].group)||a[1]-b[1]).map(x=>x[0])}return P.nav.filter(n=>!n.role)};
const $=P.$=(s,r)=>(r||document).querySelector(s);
P.$$=(s,r)=>[...(r||document).querySelectorAll(s)];
P.h=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const h=P.h;
P.rp=n=>'Rp '+Number(n||0).toLocaleString('id-ID');
P.isLife=d=>!!d&&String(d).slice(0,4)==='2099';
P.fdate=d=>{if(!d)return '-';const x=new Date(String(d).length<=10?d+'T00:00:00':d);return isNaN(x)?'-':x.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})};
P.fdt=d=>{const x=new Date(d);return isNaN(x)?'-':x.toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})};
P.ago=d=>{const s=(Date.now()-new Date(d))/1000;if(isNaN(s))return '-';if(s<60)return 'baru saja';if(s<3600)return Math.floor(s/60)+' mnt lalu';if(s<86400)return Math.floor(s/3600)+' jam lalu';return Math.floor(s/86400)+' hari lalu'};
P.today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'});
P.role=()=>(P.user&&P.user.role)||'user';
P.isAdmin=()=>['admin','developer'].includes(P.role());
P.isDev=()=>P.role()==='developer';
P.stBadge=(st,left)=>{st=String(st||'').toLowerCase();if(st==='active')return left!=null&&left<=7?'<span class="pill wa">Segera habis</span>':'<span class="pill ok">Aktif</span>';if(st==='expired')return '<span class="pill er">Kedaluwarsa</span>';if(st==='revoked'||st==='banned')return '<span class="pill er">Dicabut</span>';if(st==='hold')return '<span class="pill wa">Ditahan</span>';return '<span class="pill">Disable</span>'};
P.expText=(exp,left)=>P.isLife(exp)?'Lifetime':(left==null?'-':(left<0?'Berakhir '+(-left)+' hari lalu':left===0?'Berakhir hari ini':left+' hari lagi'));
const store={get(k){try{return localStorage.getItem(k)||sessionStorage.getItem(k)||''}catch(e){return ''}},set(k,v,persist){try{(persist?localStorage:sessionStorage).setItem(k,v);(persist?sessionStorage:localStorage).removeItem(k)}catch(e){}},del(k){try{localStorage.removeItem(k);sessionStorage.removeItem(k)}catch(e){}}};
P.store=store;
/* toast */
P.toast=(m,t)=>{const b=$('#toasts'),e=document.createElement('div');e.className='toast '+(t||'');e.textContent=m;b.appendChild(e);setTimeout(()=>e.remove(),t==='er'?5200:3200)};
/* modal */
P.modal=(html,onMount)=>{P.closeModal();const o=document.createElement('div');o.id='ov';o.innerHTML='<div class="modal">'+html+'</div>';o.addEventListener('mousedown',e=>{if(e.target===o)P.closeModal()});document.body.appendChild(o);if(onMount)onMount(o);const f=o.querySelector('input,textarea,select');if(f&&innerWidth>860)f.focus();return o};
P.closeModal=()=>{const o=$('#ov');if(o)o.remove()};
P.confirm=(title,msg,okLabel,danger)=>new Promise(res=>{const o=P.modal(`<h2>${h(title)}</h2><p class="mu" style="margin-bottom:16px">${msg}</p><div class="row" style="justify-content:flex-end"><button class="btn g" data-v="0">Batal</button><button class="btn ${danger?'d':''}" data-v="1">${h(okLabel||'Ya, lanjutkan')}</button></div>`);o.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){P.closeModal();res(b.dataset.v==='1')}});o.addEventListener('mousedown',e=>{if(e.target===o)res(false)})});
P.prompt=(title,label,val,ph)=>new Promise(res=>{const o=P.modal(`<h2>${h(title)}</h2><label class="f">${h(label)}</label><input class="in" id="pm-in" value="${h(val||'')}" placeholder="${h(ph||'')}"><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn g" data-v="0">Batal</button><button class="btn" data-v="1">Simpan</button></div>`);const go=ok=>{const v=$('#pm-in',o).value.trim();P.closeModal();res(ok?v:null)};o.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)go(b.dataset.v==='1')});$('#pm-in',o).addEventListener('keydown',e=>{if(e.key==='Enter')go(true)})});
/* busy button helper */
P.busy=async(btn,fn)=>{if(btn){if(btn.disabled)return;btn.disabled=true}try{return await fn()}finally{if(btn)btn.disabled=false}};
/* api */
let refreshing=null;
async function tryRefresh(){if(refreshing)return refreshing;refreshing=(async()=>{const rt=store.get('mindhub_rt');if(!rt)return false;try{const r=await fetch(CAPI,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'refresh',refresh_token:rt})});const d=await r.json();if(!r.ok||!d.token)return false;setSession(d);return true}catch(e){return false}})();const r=await refreshing;refreshing=null;return r}
function setSession(d,persist){const pers=persist!=null?persist:!!localStorage.getItem('mindhub_rt');P.tok=d.token;store.set('mindhub_tk',d.token,pers);if(d.refresh_token)store.set('mindhub_rt',d.refresh_token,pers);if(d.user)P.user=d.user}
P.setSession=setSession;
P.capi=async(action,body,opt)=>{opt=opt||{};const go=async()=>{const hd={'Content-Type':'application/json'};if(P.tok)hd.Authorization='Bearer '+P.tok;const r=await fetch(CAPI,{method:'POST',headers:hd,body:JSON.stringify(Object.assign({action},body||{}))});let d={};try{d=await r.json()}catch(e){}return{r,d}};let x;try{x=await go()}catch(e){throw new Error('Tidak dapat terhubung ke server.')}
 if(x.r.status===401&&!opt.noAuth&&P.tok&&await tryRefresh())x=await go();
 if(x.r.status===401&&!opt.noAuth&&P.tok&&action!=='login'){P.logout(true);throw new Error('Sesi berakhir. Silakan login lagi.')}
 if(!x.r.ok||x.d.success===false){const e=new Error(x.d.message||x.d.error||('Terjadi kesalahan ('+x.r.status+')'));e.code=x.d.code;e.data=x.d;throw e}return x.d};
P.vapi=async(action,params,body)=>{const hd={};if(P.tok)hd.Authorization='Bearer '+P.tok;let r;try{if(body){hd['Content-Type']='application/json';r=await fetch(VAPI,{method:'POST',headers:hd,body:JSON.stringify(Object.assign({action},body))})}else r=await fetch(VAPI+'?action='+action+'&'+new URLSearchParams(Object.assign({_t:Date.now()},params||{})),{headers:hd,cache:'no-store'})}catch(e){throw new Error('Tidak dapat terhubung ke server.')}
 let d={};try{d=await r.json()}catch(e){}if(!r.ok||d.success===false||(d.error&&!d.success&&r.status>=400)){const e=new Error(d.error||d.message||('Terjadi kesalahan ('+r.status+')'));e.status=r.status;throw e}return d};
/* safe call wrapper → toast error */
P.try=async(fn,errBox)=>{try{return await fn()}catch(e){if(errBox)errBox.innerHTML='<div class="note er">'+h(e.message)+'</div>';else P.toast(e.message,'er');return undefined}};
/* canvas chart (bar/line) */
P.chart=(cv,labels,series,opt)=>{opt=opt||{};const dpr=devicePixelRatio||1,w=cv.clientWidth||300,hgt=cv.clientHeight||190;cv.width=w*dpr;cv.height=hgt*dpr;const c=cv.getContext('2d');c.scale(dpr,dpr);c.clearRect(0,0,w,hgt);const pad={l:38,r:8,t:10,b:22},iw=w-pad.l-pad.r,ih=hgt-pad.t-pad.b;let mx=Math.max(1,...series.flatMap(s=>s.v));mx=Math.ceil(mx*1.1);c.font='10px system-ui';c.fillStyle='#8b90b4';c.strokeStyle='rgba(255,255,255,.07)';for(let i=0;i<=3;i++){const y=pad.t+ih*(1-i/3);c.beginPath();c.moveTo(pad.l,y);c.lineTo(w-pad.r,y);c.stroke();c.textAlign='right';const val=mx*i/3;c.fillText(opt.fmt?opt.fmt(val):Math.round(val),pad.l-5,y+3)}
 const n=labels.length,step=iw/Math.max(1,n);c.textAlign='center';labels.forEach((l,i)=>{if(n<=12||i%Math.ceil(n/10)===0)c.fillText(l,pad.l+step*i+step/2,hgt-6)});
 if(opt.type==='line'){series.forEach(s=>{c.strokeStyle=s.c;c.lineWidth=2;c.beginPath();s.v.forEach((v,i)=>{const x=pad.l+step*i+step/2,y=pad.t+ih*(1-v/mx);i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke()})}
 else{const k=series.length,bw=Math.max(2,Math.min(26,step/(k+.6)));series.forEach((s,si)=>{c.fillStyle=s.c;s.v.forEach((v,i)=>{const bh=ih*v/mx,x=pad.l+step*i+step/2-bw*k/2+si*bw,y=pad.t+ih-bh;c.beginPath();c.roundRect?c.roundRect(x,y,bw-1,bh,3):c.rect(x,y,bw-1,bh);c.fill()})})}};
/* shell */
P.register=(id,def)=>{P.pages[id]=def};
/* Routing berbasis path: /user/overview (tautan lama /user#/overview otomatis dialihkan) */
P.path=()=>{if(/^#\//.test(location.hash)){const x=location.hash.slice(2);history.replaceState(null,'','/'+P.mode+'/'+x)}return (location.pathname.replace(/^\/(portal|admin|user|login)\/?/,'').split('/')[0]||'').split('?')[0]};
P.go=id=>{if(P.path()===id)P.render();else{history.pushState(null,'','/'+P.mode+'/'+id);P.render()}};
P.render=async()=>{if(!P.user)return;let id=P.path()||'overview';let def=P.pages[id];if(!def||!P.canOpen(id)){id='overview';def=P.pages.overview;try{history.replaceState(null,'','/'+P.mode+'/overview')}catch(e){}}P.cur=id;document.documentElement.dataset.pg=id;P.$$('.nav,#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.p===id));$('#top h1').textContent=def.title;document.title=def.title+' · MindHUB';const pg=$('#page');pg.innerHTML='<div class="grid" aria-busy="true"><div class="g-skel card" style="height:132px"></div><div class="g-skel card"></div><div class="g-skel card" style="height:220px"></div></div>';window.scrollTo(0,0);const tk=++P._tk;try{await def.render(pg,tk)}catch(e){if(tk===P._tk)pg.innerHTML='<div class="card"><div class="note er">'+h(e.message||'Gagal memuat halaman.')+'</div><div style="margin-top:12px"><button class="btn g s" onclick="P.render()">Coba lagi</button></div></div>'}};
P._tk=0;
/* pages are expected to check `P._tk` is unchanged before touching DOM after awaits */
P.stale=t=>t!==P._tk;
function buildShell(){const gOrder=[];const nv=P.navFor();nv.forEach(n=>{if(!gOrder.includes(n.group))gOrder.push(n.group)});const items=nv.map((n,i)=>[n,i]).sort((a,b)=>gOrder.indexOf(a[0].group)-gOrder.indexOf(b[0].group)||a[1]-b[1]).map(x=>x[0]);let g='',html='';items.forEach(n=>{if(n.group!==g){g=n.group;html+='<div class="nav-g">'+h(g)+'</div>'}html+=`<button class="nav" data-p="${n.id}"><span>${P.ico(n.icon)}</span>${h(n.label)}<span class="bd hide" id="bd-${n.id}"></span></button>`});
 $('#nav').innerHTML=html;const tabs=P.isAdmin()?[['overview','🏠','Beranda'],['clients','👥','Klien'],['qris','🧾','QRIS'],['more','☰','Menu']]:[['overview','🏠','Beranda'],['services','🔑','Layanan'],['backup','☁️','Backup'],['more','☰','Menu']];
 $('#tabs').innerHTML=tabs.map(t=>`<button data-p="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('');
 const u=P.user;$('#uname').innerHTML=h(u.username)+(u.verified&&P.vb?' '+P.vb(14,undefined,['developer','admin'].includes(u.role)):'');$('#urole').textContent=({developer:'Developer',admin:'Admin',user:'Pengguna'})[u.role]||u.role;setAv($('#uav'))}
function setAv(el){const u=P.user;el.innerHTML=u.avatar_url?`<img src="${h(u.avatar_url)}" alt="">`:h((u.username||'?')[0].toUpperCase())}
P.refreshAv=()=>{P.$$('.av.me').forEach(setAv)};
P.moreMenu=()=>{const items=P.navFor();P.modal('<h2>Menu</h2><div class="grid">'+items.map(n=>`<button class="li" data-p="${n.id}"><span style="font-size:20px">${P.ico(n.icon)}</span><b>${h(n.label)}</b></button>`).join('')+'<button class="li" id="mm-out"><span style="font-size:20px">'+P.ico('🚪')+'</span><b class="er">Keluar</b></button></div>',o=>{o.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b){P.closeModal();P.go(b.dataset.p)}if(e.target.closest('#mm-out')){P.closeModal();P.logout()}})})};
/* palette — pencarian global (Ctrl+K) */
P.searchProviders=[];
function palette(){
 const navItems=P.navFor();
 const o=P.modal('<div class="row" style="gap:8px"><input class="in" id="pk" placeholder="Cari halaman, perangkat, tiket, transaksi, FAQ…" style="flex:1"></div><div id="pks" class="mu" style="font-size:11px;margin-top:6px"></div><div id="pkl" style="margin-top:8px;max-height:55vh;overflow:auto;display:flex;flex-direction:column;gap:6px"></div>');
 const inp=$('#pk',o),listEl=$('#pkl',o),stEl=$('#pks',o);
 const pc=P._palCache=P._palCache||{};
 const fresh=k=>pc[k]&&Date.now()-pc[k].at<30000;
 let curIdx=0,rendered=[],alive=true,userHits=[],userTimer=null;
 const preload=async()=>{
  const tasks=[];
  if(!fresh('devs'))tasks.push((P.devs?P.devs():P.capi('list_devices').then(d=>d.devices||[])).then(v=>{pc.devs={v:v||[],at:Date.now()}}).catch(()=>{}));
  if(!fresh('tickets'))tasks.push(P.capi(P.isAdmin()?'admin_ticket_list':'ticket_list',P.isAdmin()?{status:'all'}:{}).then(d=>{pc.tickets={v:d.tickets||[],at:Date.now()}}).catch(()=>{}));
  if(!fresh('trx'))tasks.push(P.capi('my_transactions').then(d=>{pc.trx={v:d.transactions||[],at:Date.now()}}).catch(()=>{}));
  if(P.isAdmin()&&!fresh('lics'))tasks.push(P.vapi('get_all_licenses').then(d=>{pc.lics={v:d.licenses||[],at:Date.now()}}).catch(()=>{}));
  if(P.isAdmin()&&!fresh('promos'))tasks.push(P.capi('admin_promo_list').then(d=>{pc.promos={v:d.promos||[],at:Date.now()}}).catch(()=>{}));
  if(tasks.length){stEl.textContent='Memuat indeks pencarian…';await Promise.all(tasks);if(alive)paint(inp.value)}
 };
 const build=q=>{
  const ql=q.trim().toLowerCase(),out=[];
  const add=(group,icon,title,sub,badge,run)=>out.push({group,icon,title,sub,badge,run});
  navItems.filter(n=>!ql||n.label.toLowerCase().includes(ql)||n.id.toLowerCase().includes(ql)||(n.group||'').toLowerCase().includes(ql))
   .slice(0,ql?6:8).forEach(n=>add('Halaman',n.icon,n.label,n.group||'',null,()=>P.go(n.id)));
  if(ql){
   ((pc.devs&&pc.devs.v)||[]).filter(d=>[d.device_id,d.label,d.sppg_name,d.status].join(' ').toLowerCase().includes(ql))
    .slice(0,5).forEach(d=>add('Perangkat','🔑',d.label||d.sppg_name||d.device_id,d.device_id+(d.sppg_name?' · '+d.sppg_name:''),d.status,()=>P.go('services')));
   ((pc.tickets&&pc.tickets.v)||[]).filter(t=>[t.code,t.subject,t.category,t.device_id,t.username].join(' ').toLowerCase().includes(ql))
    .slice(0,5).forEach(t=>add('Tiket','🎫',t.subject,t.code+(t.username?' · @'+t.username:'')+' · '+t.status,t.status,()=>{if(P.openTicket)P.openTicket(t.id,P.isAdmin());else P.go(P.isAdmin()?'tickets':'help')}));
   ((pc.trx&&pc.trx.v)||[]).filter(t=>[t.receipt_no,t.device_id,t.paket_hari,t.amount].join(' ').toLowerCase().includes(ql))
    .slice(0,4).forEach(t=>add('Transaksi','🧾',t.receipt_no||t.device_id,t.device_id+' · '+t.paket_hari+' hari · '+P.rp(t.amount),t.status,()=>P.go('history')));
   (P.FAQ||[]).filter(f=>(f[0]+' '+f[1]).toLowerCase().includes(ql))
    .slice(0,4).forEach(f=>add('FAQ','❓',f[0],f[1].slice(0,90)+(f[1].length>90?'…':''),null,()=>{try{sessionStorage.setItem('ms_faq_q',q.trim())}catch(e){}P.go('help')}));
   if(P.isAdmin()){
    ((pc.lics&&pc.lics.v)||[]).filter(l=>[l.device_id,l.sppg_name,l.client_name,l.status].join(' ').toLowerCase().includes(ql))
     .slice(0,5).forEach(l=>add('Klien & Lisensi','📋',l.sppg_name||l.client_name||l.device_id,l.device_id+' · '+(l.exp_date||'-'),l.status,()=>{try{sessionStorage.setItem('ms_open',l.device_id)}catch(e){}P.go('clients')}));
    ((pc.promos&&pc.promos.v)||[]).filter(p=>[p.code,p.note].join(' ').toLowerCase().includes(ql))
     .slice(0,3).forEach(p=>add('Kode Promo','🏷️',p.code,(p.kind==='percent'?p.value+'%':P.rp(p.value))+(p.note?' · '+p.note:''),p.active?'aktif':'nonaktif',()=>P.go('promos')));
    userHits.slice(0,5).forEach(r=>{const u=r.user;add('Pengguna','👤','@'+u.username,(u.email||'')+' · '+(r.licenses||[]).length+'/'+(u.max_devices||3)+' perangkat',u.role,()=>{try{sessionStorage.setItem('ms_usearch_q',u.username)}catch(e){}P.go('usersearch')})});
   }
   (P.searchProviders||[]).forEach(fn=>{try{const ex=fn(ql);if(Array.isArray(ex))ex.forEach(x=>add(x.group||'Lainnya',x.icon||'•',x.title,x.sub||'',x.badge||null,x.run))}catch(e){}});
  }
  return out;
 };
 const paint=q=>{
  if(!alive||!$('#pkl',o))return;
  rendered=build(q);
  if(curIdx>=rendered.length)curIdx=0;
  if(!rendered.length){listEl.innerHTML='<div class="empty">Tidak ada hasil</div>';stEl.textContent=q.trim()?'':'Ketik untuk mencari di seluruh portal (↑↓ pilih, Enter buka)';return}
  let grp='',html='';
  rendered.forEach((it,i)=>{
   if(it.group!==grp){grp=it.group;html+=`<div class="nav-g" style="padding:6px 4px 2px">${h(grp)}</div>`}
   const on=i===curIdx?'border-color:var(--br);background:var(--s3);':'';
   html+=`<button class="li" style="width:100%;text-align:left;margin:0;${on}" data-pi="${i}"><span style="font-size:17px">${P.ico(it.icon)}</span><div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(it.title)}</b>${it.sub?`<div class="mu" style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${h(it.sub)}</div>`:''}</div>${it.badge?`<span class="pill">${h(it.badge)}</span>`:''}</button>`;
  });
  listEl.innerHTML=html;
  stEl.textContent=q.trim()?`${rendered.length} hasil ditemukan (↑↓ pilih, Enter buka)`:'Akses cepat · ketik untuk mencari halaman, perangkat, tiket, transaksi, FAQ';
 };
 const runAt=i=>{const it=rendered[i];if(!it)return;P.closeModal();it.run()};
 paint('');preload();
 inp.addEventListener('input',e=>{
  const q=e.target.value;curIdx=0;userHits=[];paint(q);
  clearTimeout(userTimer);
  if(P.isAdmin()&&q.trim().length>=2){
   userTimer=setTimeout(async()=>{try{const d=await P.capi('admin_user_search',{q:q.trim()});if(alive&&inp.value.trim()===q.trim()){userHits=d.results||[];paint(inp.value)}}catch(e){}},250);
  }
 });
 inp.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();if(rendered.length){curIdx=(curIdx+1)%rendered.length;paint(inp.value);const el=listEl.querySelector(`[data-pi="${curIdx}"]`);if(el)el.scrollIntoView({block:'nearest'})}}
  else if(e.key==='ArrowUp'){e.preventDefault();if(rendered.length){curIdx=(curIdx-1+rendered.length)%rendered.length;paint(inp.value);const el=listEl.querySelector(`[data-pi="${curIdx}"]`);if(el)el.scrollIntoView({block:'nearest'})}}
  else if(e.key==='Enter'){e.preventDefault();runAt(curIdx)}
 });
 o.addEventListener('click',e=>{const b=e.target.closest('[data-pi]');if(b)runAt(+b.dataset.pi)});
 const mo=new MutationObserver(()=>{if(!document.body.contains(o)){alive=false;clearTimeout(userTimer);mo.disconnect()}});
 mo.observe(document.body,{childList:true});
}
/* bell */
P.loadBell=async()=>{try{const d=await P.capi('notifications');P.notes=d.notifications||[];const seen=Number(store.get('ms_nseen')||0);const unread=P.notes.filter(n=>new Date(n.at||0).getTime()>seen||n.level==='danger').length;const b=$('#bdot');b.textContent=unread;b.classList.toggle('hide',!unread)}catch(e){}};
function toggleBell(){const b=$('#bell');if(!b.classList.contains('hide')){b.classList.add('hide');return}const L=P.notes||[];b.innerHTML='<div class="row" style="margin-bottom:8px"><b>Notifikasi</b><span class="sp"></span><button class="btn g s" id="bell-read">Tandai dibaca</button></div>'+(L.length?L.map((n,i)=>`<div class="nt-w" style="display:flex;gap:6px;align-items:stretch"><button class="nt ${h(n.level)}" data-ni="${i}" style="flex:1"><b>${h(n.title)}</b><span>${h(n.text||n.body)}</span></button>${String(n.id).startsWith('ann-')?`<button class="btn g s" data-dis="${i}" aria-label="Tutup pengumuman" title="Tutup pengumuman" style="align-self:flex-start">✕</button>`:''}</div>`).join(''):'<div class="empty">Tidak ada notifikasi 🎉</div>');b.classList.remove('hide');b.onclick=e=>{const dz=e.target.closest('[data-dis]');if(dz){const x=L[+dz.dataset.dis];if(x){P.capi('announcement_dismiss',{id:String(x.id).slice(4)}).then(()=>{b.classList.add('hide');P.loadBell()},()=>P.toast('Gagal menutup pengumuman','er'))}return}if(e.target.closest('#bell-read')){store.set('ms_nseen',String(Date.now()),true);$('#bdot').classList.add('hide');b.classList.add('hide');return}const n=e.target.closest('.nt');if(n){const x=L[+n.dataset.ni];b.classList.add('hide');if(x&&(x.view||x.link)&&P.pages[x.view||x.link]&&(!P.pages[x.view||x.link].role||P.pages[x.view||x.link].role()))P.go(x.view||x.link)}}}
/* start / stop */
function showApp(){$('#auth').classList.add('hide');$('#app').classList.remove('hide');buildShell();P.loadBell();setInterval(P.loadBell,300000);{const pp=location.pathname;if(!new RegExp('^/'+P.mode+'(/|$)').test(pp))history.replaceState(null,'','/'+P.mode)}P.render()}
P.logout=async quiet=>{const t=P.tok;if(t&&!quiet)try{await fetch(CAPI,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify({action:'logout'})})}catch(e){}store.del('mindhub_tk');store.del('mindhub_rt');P.tok='';P.user=null;P.cache={};if(P.mode!=='login'){try{if(quiet)sessionStorage.setItem('ms_exp','1')}catch(e){}return location.replace('/login')}const ap=$('#app');if(ap)ap.classList.add('hide');$('#auth').classList.remove('hide');P.authTab('login');if(quiet)P.toast('Sesi berakhir. Silakan login lagi.','er')};
/* auth UI */
let emailPending='';
P.authTab=t=>{P.$$('.atab').forEach(e=>e.classList.toggle('hide',e.dataset.t!==t));$('#a-msg').innerHTML=''};
const amsg=(m,t)=>{$('#a-msg').innerHTML=m?'<div class="note '+(t||'er')+'" style="margin-bottom:12px">'+h(m)+'</div>':''};
function bindAuth(){
 document.addEventListener('click',e=>{const a=e.target.closest('[data-at]');if(a){e.preventDefault();P.authTab(a.dataset.at)}});
 $('#f-login').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{amsg('');try{const d=await P.capi('login',{username:$('#l-user').value.trim(),password:$('#l-pass').value},{noAuth:true});setSession(d,$('#l-rem').checked);P.user=d.user;if(P.mode==='login'){amsg('Berhasil masuk, mengalihkan…','ok');return location.replace(P.nextUrl()||P.homeFor(d.user&&d.user.role))}if(P.homeFor(d.user&&d.user.role)!=='/'+P.mode)return location.replace(P.nextUrl()||P.homeFor(d.user&&d.user.role));showApp()}catch(x){if(x.code==='EMAIL_NOT_VERIFIED'||/verifikasi/i.test(x.message)&&x.data&&x.data.email){emailPending=x.data.email||'';$('#v-email').value=emailPending;P.authTab('verify');amsg(x.message,'wa')}else amsg(x.message)}})});
 $('#f-reg').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{amsg('');const em=$('#r-email').value.trim().toLowerCase();try{const d=await P.capi('register',{username:$('#r-user').value.trim(),email:em,password:$('#r-pass').value,device_id:$('#r-dev').value.trim().toUpperCase()||undefined},{noAuth:true});$('#v-email').value=em;P.authTab('verify');amsg(d.message||'Kode verifikasi dikirim ke email.','ok')}catch(x){amsg(x.message)}})});
 $('#f-ver').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{try{const d=await P.capi('verify_email',{email:$('#v-email').value.trim().toLowerCase(),code:$('#v-code').value.trim()},{noAuth:true});P.authTab('login');amsg(d.message||'Email terverifikasi. Silakan login.','ok')}catch(x){amsg(x.message)}})});
 $('#v-resend').addEventListener('click',async e=>{await P.busy(e.target,async()=>{try{const d=await P.capi('resend_verification',{email:$('#v-email').value.trim().toLowerCase()},{noAuth:true});amsg(d.message,'ok')}catch(x){amsg(x.message)}})});
 $('#f-forgot').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{try{const em=$('#fg-email').value.trim().toLowerCase();const d=await P.capi('forgot_password',{email:em},{noAuth:true});$('#rs-email').value=em;P.authTab('reset');amsg(d.message,'ok')}catch(x){amsg(x.message)}})});
 $('#f-reset').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{try{const d=await P.capi('reset_password',{email:$('#rs-email').value.trim().toLowerCase(),code:$('#rs-code').value.trim(),new_password:$('#rs-pass').value},{noAuth:true});P.authTab('login');amsg(d.message,'ok')}catch(x){amsg(x.message)}})});
 P.$$('[data-eye]').forEach(b=>b.addEventListener('click',()=>{const i=document.getElementById(b.dataset.eye);i.type=i.type==='password'?'text':'password'}));
}
function bindShell(){
 $('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)P.go(b.dataset.p)});
 $('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;if(b.dataset.p==='more')P.moreMenu();else P.go(b.dataset.p)});
 $('#btn-bell').addEventListener('click',e=>{e.stopPropagation();toggleBell()});
 document.addEventListener('click',e=>{if(!e.target.closest('#bell')&&!e.target.closest('#btn-bell'))$('#bell').classList.add('hide')});
 $('#btn-pal').addEventListener('click',palette);$('#btn-out').addEventListener('click',()=>P.logout());
 $('#uchip').addEventListener('click',()=>P.go('profile'));
 addEventListener('popstate',()=>{if(P.user)P.render()});addEventListener('hashchange',()=>{if(P.user)P.render()});
 addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&P.user){e.preventDefault();palette()}if(e.key==='Escape')P.closeModal()});
}
P.start=async()=>{try{const dp=sessionStorage.getItem('ms_deep');if(dp){sessionStorage.removeItem('ms_deep');history.replaceState(null,'',dp)}}catch(e){}bindAuth();if(P.mode!=='login')bindShell();try{if(P.mode==='login'&&sessionStorage.getItem('ms_exp')){sessionStorage.removeItem('ms_exp');P.toast('Sesi berakhir. Silakan login lagi.','er')}}catch(e){}const u=new URLSearchParams(location.search);if(u.get('reset')){$('#rs-email').value=u.get('email')||'';P.authTab('reset')}
 P.tok=store.get('mindhub_tk');if(!P.tok&&!store.get('mindhub_rt')){if(P.mode!=='login')location.replace('/login'+location.search);return}
 try{let d;try{d=await P.capi('me')}catch(e){if(!(await tryRefresh()))throw e;d=await P.capi('me')}P.user=d.user;P.devicesMe=d.devices;const hm=P.homeFor(d.user.role);if(P.mode==='login'||hm!=='/'+P.mode){location.replace(P.mode==='login'&&P.nextUrl()||hm);return}showApp()}catch(e){P.logout(true)}};
})();
