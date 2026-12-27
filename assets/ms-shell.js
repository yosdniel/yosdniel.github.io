/* MindHUB Glass — Phase 2: indikator kesegaran/koneksi, tinggi judul untuk header kaca, animasi auth */
(function(){
 const d=document,$=s=>d.querySelector(s),M=()=>window.MS&&MS.motion;
 let last=Date.now(),fr;
 const fmt=t=>new Date(t).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
 function paint(){fr=fr||$('#fresh');if(!fr)return;const off=!navigator.onLine;fr.classList.toggle('off',off);fr.innerHTML=off?'<i></i>Offline · ketuk untuk coba lagi':'<i></i>'+fmt(last);fr.title=off?'Koneksi terputus':'Data terakhir dimuat '+new Date(last).toLocaleString('id-ID')}
 function mount(){const top=$('#top');if(!top||$('#fresh'))return;const e=d.createElement('span');e.id='fresh';e.setAttribute('role','status');e.onclick=()=>{if(!navigator.onLine)return;window.P&&P.render&&P.render()};const sp=top.querySelector('.sp');top.insertBefore(e,sp?sp.nextSibling:top.firstChild);paint();measure()}
 function measure(){const t=$('#top .ttl'),top=$('#top');if(!t||!top)return;top.style.setProperty('--ttl-h',t.offsetHeight+'px')}
 /* tiap respons API sukses = data segar */
 const f=window.fetch;window.fetch=function(u){const api=String(u&&u.url||u).includes('/api/');return f.apply(this,arguments).then(r=>{if(api&&r.ok){last=Date.now();paint()}return r})};
 addEventListener('online',paint);addEventListener('offline',paint);setInterval(paint,60000);
 /* header mengecil saat gulir */
 addEventListener('scroll',()=>{const t=$('#top');if(t)t.classList.toggle('sc',scrollY>40)},{passive:true});
 addEventListener('resize',measure);
 new MutationObserver(()=>{mount();measure()}).observe(d.documentElement,{childList:true,subtree:true});
 /* auth: shake kartu saat galat, reveal saat sukses */
 d.addEventListener('DOMContentLoaded',()=>{const m=$('#a-msg'),card=$('.acard');if(!m||!card)return;
  new MutationObserver(()=>{const n=m.querySelector('.note');if(!n)return;if(n.classList.contains('er')||n.classList.contains('err')){card.classList.remove('g-shake');void card.offsetWidth;card.classList.add('g-shake');const bad=card.querySelector('.atab:not(.hide) input:invalid')||card.querySelector('.atab:not(.hide) input');M()&&bad&&M().invalid(bad)}else if(n.classList.contains('ok')){card.classList.add('g-ok')}}).observe(m,{childList:true})})
})();
