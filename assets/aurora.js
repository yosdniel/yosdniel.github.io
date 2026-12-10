/* Mindspace Aurora: tema, reveal, spotlight, progres scroll, palette perintah (Ctrl/Cmd+K atau "/") */
(function(){
  var doc=document.documentElement;
  function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
  function setTheme(t){doc.setAttribute('data-theme',t);store('ms-theme',t);var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',t==='light'?'#f6f4ff':'#07060f');
    document.querySelectorAll('[data-theme-toggle]').forEach(function(b){b.setAttribute('aria-label',t==='light'?'Ganti ke tema gelap':'Ganti ke tema terang');b.textContent=t==='light'?'🌙':'☀️'})}
  window.msToggleTheme=function(){setTheme(doc.getAttribute('data-theme')==='light'?'dark':'light')};
  window.msToast=function(msg){var t=document.getElementById('toast');if(!t)return;t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('show')},2600)};
  document.addEventListener('DOMContentLoaded',function(){
    setTheme(doc.getAttribute('data-theme')||'dark');
    document.querySelectorAll('[data-theme-toggle]').forEach(function(b){b.addEventListener('click',window.msToggleTheme)});
    // reveal
    var rv=document.querySelectorAll('.reveal');
    if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12,rootMargin:'0px 0px -40px 0px'});rv.forEach(function(el){io.observe(el)})}else rv.forEach(function(el){el.classList.add('in')});
    // spotlight
    document.addEventListener('pointermove',function(e){var c=e.target.closest&&e.target.closest('.card');if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')},{passive:true});
    // progres + menu aktif
    var bar=document.querySelector('.ms-progress'),links=[].slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
    function onScroll(){var h=doc.scrollHeight-innerHeight;if(bar)bar.style.transform='scaleX('+(h>0?Math.min(scrollY/h,1):0)+')';
      var cur=null;links.forEach(function(a){var s=document.querySelector(a.getAttribute('href'));if(s&&s.getBoundingClientRect().top<innerHeight*.4)cur=a});links.forEach(function(a){a.classList.toggle('on',a===cur)})}
    addEventListener('scroll',onScroll,{passive:true});onScroll();
    // palette
    var items=(window.MS_PALETTE||[]).concat([{icon:'🌗',label:'Ganti tema terang / gelap',hint:'Tema',run:window.msToggleTheme}]);
    var pal=document.createElement('div');pal.className='pal';pal.innerHTML='<div class="pal-box" role="dialog" aria-modal="true" aria-label="Palet perintah"><input placeholder="Cari halaman atau perintah…" aria-label="Cari" autocomplete="off"><div class="pal-list" role="listbox"></div><div class="pal-foot"><span>↑↓ pilih</span><span>↵ buka</span><span>esc tutup</span></div></div>';
    document.body.appendChild(pal);var inp=pal.querySelector('input'),list=pal.querySelector('.pal-list'),sel=0,shown=[];
    function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
    function draw(){var q=inp.value.trim().toLowerCase();shown=items.filter(function(i){if(i.when&&!i.when())return false;return !q||(i.label+' '+(i.hint||'')).toLowerCase().indexOf(q)>-1});sel=Math.min(sel,Math.max(shown.length-1,0));
      list.innerHTML=shown.length?shown.map(function(i,n){return '<button class="pal-item'+(n===sel?' sel':'')+'" role="option" data-n="'+n+'"><span>'+i.icon+'</span>'+esc(i.label)+'<small>'+esc(i.hint||'')+'</small></button>'}).join(''):'<div class="pal-empty">Tidak ada hasil.</div>'}
    function open(){pal.classList.add('open');inp.value='';sel=0;draw();setTimeout(function(){inp.focus()},20)}
    function close(){pal.classList.remove('open')}
    function run(i){close();if(!i)return;if(i.run)i.run();else if(i.href){if(i.href.charAt(0)==='#'){var t=document.querySelector(i.href);if(t)t.scrollIntoView({behavior:'smooth'})}else location.href=i.href}}
    window.msPalette=open;
    document.querySelectorAll('[data-open-palette]').forEach(function(b){b.addEventListener('click',open)});
    pal.addEventListener('mousedown',function(e){if(e.target===pal)close()});
    list.addEventListener('click',function(e){var b=e.target.closest('.pal-item');if(b)run(shown[+b.dataset.n])});
    inp.addEventListener('input',function(){sel=0;draw()});
    addEventListener('keydown',function(e){
      var typing=/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'');
      if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')||(!typing&&e.key==='/'&&!pal.classList.contains('open'))){e.preventDefault();open();return}
      if(!pal.classList.contains('open'))return;
      if(e.key==='Escape')close();
      else if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(sel+1,shown.length-1);draw()}
      else if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(sel-1,0);draw()}
      else if(e.key==='Enter'){e.preventDefault();run(shown[sel])}
    });
  });
})();
