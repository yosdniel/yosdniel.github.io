/* MindHUB Portal v4 — core: state, API, UI helpers, auth, router */
(function(){
'use strict';
const CAPI='https://mindspace-id.vercel.app/api/config',VAPI='https://mindspace-id.vercel.app/api/tokopay';
const P=window.P={CAPI,VAPI,user:null,tok:'',pages:{},nav:[],cache:{},cur:'',ver:'4.0.0'};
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
P.stBadge=(st,left)=>{st=String(st||'').toLowerCase();if(st==='active')return left!=null&&left<=7?'<span class="pill wa">Segera habis</span>':'<span class="pill ok">Aktif</span>';if(st==='expired')return '<span class="pill er">Kedaluwarsa</span>';if(st==='revoked'||st==='banned')return '<span class="pill er">Diblokir</span>';return '<span class="pill">Nonaktif</span>'};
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
P.path=()=>{if(/^#\//.test(location.hash)){const x=location.hash.slice(2);history.replaceState(null,'','/user/'+x)}return (location.pathname.replace(/^\/user\/?/,'').split('/')[0]||'').split('?')[0]};
P.go=id=>{if(P.path()===id)P.render();else{history.pushState(null,'','/user/'+id);P.render()}};
P.render=async()=>{if(!P.user)return;let id=P.path()||'overview';let def=P.pages[id];if(!def||(def.role&&!def.role())){id='overview';def=P.pages.overview}P.cur=id;P.$$('.nav,#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.p===id));$('#top h1').textContent=def.title;document.title=def.title+' · MindHUB';const pg=$('#page');pg.innerHTML='<div class="grid"><div class="skel"></div><div class="skel"></div></div>';window.scrollTo(0,0);const tk=++P._tk;try{await def.render(pg,tk)}catch(e){if(tk===P._tk)pg.innerHTML='<div class="card"><div class="note er">'+h(e.message||'Gagal memuat halaman.')+'</div><div style="margin-top:12px"><button class="btn g s" onclick="P.render()">Coba lagi</button></div></div>'}};
P._tk=0;
/* pages are expected to check `P._tk` is unchanged before touching DOM after awaits */
P.stale=t=>t!==P._tk;
function buildShell(){const gOrder=[];P.nav.forEach(n=>{if(!gOrder.includes(n.group))gOrder.push(n.group)});const items=P.nav.filter(n=>!n.role||n.role()).map((n,i)=>[n,i]).sort((a,b)=>gOrder.indexOf(a[0].group)-gOrder.indexOf(b[0].group)||a[1]-b[1]).map(x=>x[0]);let g='',html='';items.forEach(n=>{if(n.group!==g){g=n.group;html+='<div class="nav-g">'+h(g)+'</div>'}html+=`<button class="nav" data-p="${n.id}"><span>${n.icon}</span>${h(n.label)}<span class="bd hide" id="bd-${n.id}"></span></button>`});
 $('#nav').innerHTML=html;const tabs=P.isAdmin()?[['overview','🏠','Beranda'],['clients','👥','Klien'],['qris','🧾','QRIS'],['more','☰','Menu']]:[['overview','🏠','Beranda'],['services','🔑','Layanan'],['backup','☁️','Backup'],['more','☰','Menu']];
 $('#tabs').innerHTML=tabs.map(t=>`<button data-p="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('');
 const u=P.user;$('#uname').textContent=u.username;$('#urole').textContent=({developer:'Developer',admin:'Admin',user:'Pengguna'})[u.role]||u.role;setAv($('#uav'))}
function setAv(el){const u=P.user;el.innerHTML=u.avatar_url?`<img src="${h(u.avatar_url)}" alt="">`:h((u.username||'?')[0].toUpperCase())}
P.refreshAv=()=>{P.$$('.av.me').forEach(setAv)};
P.moreMenu=()=>{const items=P.nav.filter(n=>!n.role||n.role());P.modal('<h2>Menu</h2><div class="grid">'+items.map(n=>`<button class="li" data-p="${n.id}"><span style="font-size:20px">${n.icon}</span><b>${h(n.label)}</b></button>`).join('')+'<button class="li" id="mm-out"><span style="font-size:20px">🚪</span><b class="er">Keluar</b></button></div>',o=>{o.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b){P.closeModal();P.go(b.dataset.p)}if(e.target.closest('#mm-out')){P.closeModal();P.logout()}})})};
/* palette (Ctrl+K) */
function palette(){const items=P.nav.filter(n=>!n.role||n.role());const o=P.modal('<input class="in" id="pk" placeholder="Cari halaman…"><div id="pkl" style="margin-top:10px"></div>');const paint=q=>{$('#pkl',o).innerHTML=items.filter(n=>n.label.toLowerCase().includes(q.toLowerCase())).map(n=>`<button class="li" style="width:100%" data-p="${n.id}">${n.icon} <b>${h(n.label)}</b></button>`).join('')||'<div class="empty">Tidak ada hasil</div>'};paint('');$('#pk',o).addEventListener('input',e=>paint(e.target.value));$('#pk',o).addEventListener('keydown',e=>{if(e.key==='Enter'){const b=$('#pkl [data-p]',o);if(b){P.closeModal();P.go(b.dataset.p)}}});o.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b){P.closeModal();P.go(b.dataset.p)}})}
/* bell */
P.loadBell=async()=>{try{const d=await P.capi('notifications');P.notes=d.notifications||[];const seen=Number(store.get('ms_nseen')||0);const unread=P.notes.filter(n=>new Date(n.at||0).getTime()>seen||n.level==='danger').length;const b=$('#bdot');b.textContent=unread;b.classList.toggle('hide',!unread)}catch(e){}};
function toggleBell(){const b=$('#bell');if(!b.classList.contains('hide')){b.classList.add('hide');return}const L=P.notes||[];b.innerHTML='<div class="row" style="margin-bottom:8px"><b>Notifikasi</b><span class="sp"></span><button class="btn g s" id="bell-read">Tandai dibaca</button></div>'+(L.length?L.map((n,i)=>`<button class="nt ${h(n.level)}" data-ni="${i}"><b>${h(n.title)}</b><span>${h(n.text||n.body)}</span></button>`).join(''):'<div class="empty">Tidak ada notifikasi 🎉</div>');b.classList.remove('hide');b.onclick=e=>{if(e.target.closest('#bell-read')){store.set('ms_nseen',String(Date.now()),true);$('#bdot').classList.add('hide');b.classList.add('hide');return}const n=e.target.closest('.nt');if(n){const x=L[+n.dataset.ni];b.classList.add('hide');if(x&&(x.view||x.link)&&P.pages[x.view||x.link]&&(!P.pages[x.view||x.link].role||P.pages[x.view||x.link].role()))P.go(x.view||x.link)}}}
/* start / stop */
function showApp(){$('#auth').classList.add('hide');$('#app').classList.remove('hide');buildShell();P.loadBell();setInterval(P.loadBell,300000);if(!P.path())history.replaceState(null,'','/user/overview');P.render()}
P.logout=async quiet=>{const t=P.tok;if(t&&!quiet)try{await fetch(CAPI,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify({action:'logout'})})}catch(e){}store.del('mindhub_tk');store.del('mindhub_rt');P.tok='';P.user=null;P.cache={};location.hash='';$('#app').classList.add('hide');$('#auth').classList.remove('hide');P.authTab('login');if(quiet)P.toast('Sesi berakhir. Silakan login lagi.','er')};
/* auth UI */
let emailPending='';
P.authTab=t=>{P.$$('.atab').forEach(e=>e.classList.toggle('hide',e.dataset.t!==t));$('#a-msg').innerHTML=''};
const amsg=(m,t)=>{$('#a-msg').innerHTML=m?'<div class="note '+(t||'er')+'" style="margin-bottom:12px">'+h(m)+'</div>':''};
function bindAuth(){
 document.addEventListener('click',e=>{const a=e.target.closest('[data-at]');if(a){e.preventDefault();P.authTab(a.dataset.at)}});
 $('#f-login').addEventListener('submit',async e=>{e.preventDefault();const b=$('button[type=submit]',e.target);await P.busy(b,async()=>{amsg('');try{const d=await P.capi('login',{username:$('#l-user').value.trim(),password:$('#l-pass').value},{noAuth:true});setSession(d,$('#l-rem').checked);P.user=d.user;showApp()}catch(x){if(x.code==='EMAIL_NOT_VERIFIED'||/verifikasi/i.test(x.message)&&x.data&&x.data.email){emailPending=x.data.email||'';$('#v-email').value=emailPending;P.authTab('verify');amsg(x.message,'wa')}else amsg(x.message)}})});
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
P.start=async()=>{bindAuth();bindShell();const u=new URLSearchParams(location.search);if(u.get('reset')){$('#rs-email').value=u.get('email')||'';P.authTab('reset')}
 P.tok=store.get('mindhub_tk');if(!P.tok&&!store.get('mindhub_rt')){return}
 try{let d;try{d=await P.capi('me')}catch(e){if(!(await tryRefresh()))throw e;d=await P.capi('me')}P.user=d.user;P.devicesMe=d.devices;showApp()}catch(e){P.logout(true)}};
})();
