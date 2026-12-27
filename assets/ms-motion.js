/* MindHUB Glass — modul gerak terpusat (Phase 1). API: window.MS.motion. Hanya transform/opacity. */
(function(){
 const RM=matchMedia('(prefers-reduced-motion:reduce)'),d=document,$=(s,r)=> (r||d).querySelector(s);
 const M={reduced:()=>RM.matches};
 /* progress bar tipis: otomatis mengikuti fetch ke /api/ */
 let bar,n=0,t;const ensure=()=>bar||(bar=d.body.appendChild(Object.assign(d.createElement('div'),{id:'ms-prog'})));
 M.start=()=>{if(!d.body)return;ensure();if(n++)return;clearTimeout(t);bar.classList.add('on');bar.style.transform='scaleX(.15)';t=setTimeout(()=>bar.style.transform='scaleX(.7)',120)};
 M.done=()=>{if(!bar||--n>0)return;n=0;bar.style.transform='scaleX(1)';t=setTimeout(()=>{bar.classList.remove('on');bar.style.transform='scaleX(0)'},260)};
 const f=window.fetch;if(f&&!f.__ms)window.fetch=Object.assign(function(u,o){const api=String(u&&u.url||u).includes('/api/');if(api)M.start();return f.apply(this,arguments).finally(()=>{if(api)M.done()})},{__ms:1});
 /* tombol loading tanpa layout shift (lebar dikunci) */
 M.btn=(b,on)=>{if(!b)return;if(on){b.style.minWidth=b.offsetWidth+'px';b.classList.add('is-loading');b.setAttribute('aria-busy','true')}else{b.classList.remove('is-loading');b.removeAttribute('aria-busy');b.style.minWidth=''}};
 /* skeleton: isi wadah dengan kerangka sesuai struktur (rows baris atau cards kartu) */
 M.skeleton=(el,o)=>{o=o||{};const r=o.rows||3,c=o.cards||0;el.setAttribute('aria-busy','true');el.innerHTML=(c?'<div class="g-skel card"></div>'.repeat(c):'')+Array.from({length:r},(_,i)=>`<div class="g-skel line" style="width:${100-i*12}%"></div>`).join('')};
 M.unskeleton=el=>el.removeAttribute('aria-busy');
 /* validasi inline: shake + tandai + fokus */
 M.invalid=(el,msg)=>{if(!el)return;el.classList.remove('g-shake');void el.offsetWidth;el.classList.add('g-invalid','g-shake');if(msg)el.setAttribute('aria-description',msg);el.focus&&el.focus();el.addEventListener('input',()=>el.classList.remove('g-invalid'),{once:true})};
 /* status semantik reusable (badge): wait|proc|ok|err|exp */
 const L={wait:'Menunggu',proc:'Diproses',ok:'Berhasil',err:'Ditolak',exp:'Kedaluwarsa'};
 M.badge=(s,t)=>`<span class="g-badge" data-s="${s}" role="status">${t||L[s]||s}</span>`;
 /* reveal berurutan untuk anak elemen */
 M.stagger=(el,step)=>{if(RM.matches)return;[...el.children].forEach((c,i)=>{c.style.animationDelay=(i*(step||50))+'ms';c.classList.add('g-enter')})};
 /* angka naik (tabular) */
 M.count=(el,to,ms)=>{if(RM.matches){el.textContent=to;return}const t0=performance.now();ms=ms||800;(function s(t){const k=Math.min(1,(t-t0)/ms);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(s)})(t0)};
 /* hubungkan ke P.busy bila ada */
 const hook=()=>{if(!window.P||!P.busy||P.busy.__ms)return;const o=P.busy;P.busy=function(b,fn){if(b&&b.disabled)return o.apply(this,arguments);M.btn(b,true);const r=o.apply(this,arguments);Promise.resolve(r).finally(()=>M.btn(b,false));return r};P.busy.__ms=1};
 d.addEventListener('DOMContentLoaded',()=>{ensure();hook();setTimeout(hook,0)});
 window.MS=Object.assign(window.MS||{},{motion:M});
})();
