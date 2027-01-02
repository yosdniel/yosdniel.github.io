/* Ikon Font Awesome: memetakan emoji ikon UI ke kelas FA dan mengganti emoji di awal judul, tombol, dan label.
   Emoji di dalam isi pesan, post, atau chat tidak disentuh (elemen .pm, .di, .dmi, .ttl, .bub dilewati). */
(function(){
'use strict';
var MAP=Object.assign({},{medal:'fa-solid fa-medal',trophy:'fa-solid fa-trophy',award:'fa-solid fa-award',star:'fa-solid fa-star',crown:'fa-solid fa-crown',shield:'fa-solid fa-shield-halved',usershield:'fa-solid fa-user-shield',gem:'fa-solid fa-gem',fire:'fa-solid fa-fire',bolt:'fa-solid fa-bolt',rocket:'fa-solid fa-rocket',brain:'fa-solid fa-brain',book:'fa-solid fa-book-open',graduation:'fa-solid fa-graduation-cap',certificate:'fa-solid fa-certificate',handshake:'fa-solid fa-handshake',bullhorn:'fa-solid fa-bullhorn',bug:'fa-solid fa-bug',lightbulb:'fa-solid fa-lightbulb',check:'fa-solid fa-circle-check',seedling:'fa-solid fa-seedling',heart:'fa-solid fa-heart',users:'fa-solid fa-users',comments:'fa-solid fa-comments',flag:'fa-solid fa-flag',compass:'fa-solid fa-compass',thumbtack:'fa-solid fa-thumbtack',envelope:'fa-solid fa-envelope',desktop:'fa-solid fa-desktop',puzzle:'fa-solid fa-puzzle-piece',card:'fa-solid fa-credit-card',shieldheart:'fa-solid fa-shield-heart',github:'fa-brands fa-github',discord:'fa-brands fa-discord',telegram:'fa-brands fa-telegram',youtube:'fa-brands fa-youtube',whatsapp:'fa-brands fa-whatsapp',instagram:'fa-brands fa-instagram',tiktok:'fa-brands fa-tiktok',linkedin:'fa-brands fa-linkedin',x:'fa-brands fa-x-twitter',chrome:'fa-brands fa-chrome',android:'fa-brands fa-android',apple:'fa-brands fa-apple',windows:'fa-brands fa-windows'},{'✨':'fa-solid fa-sparkles','🔒':'fa-solid fa-lock','🎉':'fa-solid fa-champagne-glasses','☁':'fa-solid fa-cloud','✅':'fa-solid fa-circle-check','🧾':'fa-solid fa-receipt','🔑':'fa-solid fa-key','📊':'fa-solid fa-chart-simple','👁':'fa-solid fa-eye','📌':'fa-solid fa-thumbtack','🖥':'fa-solid fa-desktop','⚡':'fa-solid fa-bolt','🛡':'fa-solid fa-shield-halved','🎁':'fa-solid fa-gift','🚀':'fa-solid fa-rocket','🔗':'fa-solid fa-link','🔍':'fa-solid fa-magnifying-glass','⭐':'fa-solid fa-star','🏷':'fa-solid fa-tag','💬':'fa-solid fa-comment','👥':'fa-solid fa-users','🎫':'fa-solid fa-ticket','👤':'fa-solid fa-user','🔔':'fa-solid fa-bell','🤖':'fa-solid fa-robot','✉':'fa-solid fa-envelope','⬇':'fa-solid fa-download','🚫':'fa-solid fa-ban','🙈':'fa-solid fa-eye-slash','✓':'fa-solid fa-check','✔':'fa-solid fa-check','✏':'fa-solid fa-pen','🏠':'fa-solid fa-house','🚪':'fa-solid fa-right-from-bracket','♾':'fa-solid fa-infinity','⚙':'fa-solid fa-gear','🗑':'fa-solid fa-trash','🔥':'fa-solid fa-fire','✎':'fa-solid fa-pen','📋':'fa-solid fa-clipboard','✕':'fa-solid fa-xmark','❌':'fa-solid fa-xmark','☆':'fa-solid fa-star','★':'fa-solid fa-star','🛠':'fa-solid fa-wrench','🔎':'fa-solid fa-magnifying-glass','🕘':'fa-solid fa-clock','🕒':'fa-solid fa-clock','📈':'fa-solid fa-chart-line','➕':'fa-solid fa-plus','🏅':'fa-solid fa-medal','🎖':'fa-solid fa-medal','🥇':'fa-solid fa-medal','🥈':'fa-solid fa-medal','🥉':'fa-solid fa-medal','🙏':'fa-solid fa-hands-praying','🧠':'fa-solid fa-brain','☰':'fa-solid fa-bars','🏆':'fa-solid fa-trophy','💰':'fa-solid fa-coins','📜':'fa-solid fa-scroll','🔐':'fa-solid fa-lock','⚠':'fa-solid fa-triangle-exclamation','🎟':'fa-solid fa-ticket','💾':'fa-solid fa-floppy-disk','🚩':'fa-solid fa-flag','💡':'fa-solid fa-lightbulb','❓':'fa-solid fa-circle-question','🗓':'fa-solid fa-calendar','🛰':'fa-solid fa-satellite','💳':'fa-solid fa-credit-card','📣':'fa-solid fa-bullhorn','🩺':'fa-solid fa-stethoscope','💻':'fa-solid fa-laptop','🎨':'fa-solid fa-palette','🛟':'fa-solid fa-life-ring','📝':'fa-solid fa-pen-to-square','📎':'fa-solid fa-paperclip','🔕':'fa-solid fa-bell-slash','📍':'fa-solid fa-location-dot','⛔':'fa-solid fa-ban','🌓':'fa-solid fa-circle-half-stroke','🌗':'fa-solid fa-circle-half-stroke','🏦':'fa-solid fa-building-columns','🧩':'fa-solid fa-puzzle-piece','📦':'fa-solid fa-box','🤝':'fa-solid fa-handshake','📷':'fa-solid fa-camera','🔁':'fa-solid fa-rotate','📚':'fa-solid fa-book','🎲':'fa-solid fa-dice','🧬':'fa-solid fa-dna','🎤':'fa-solid fa-microphone','🌙':'fa-solid fa-moon','☀':'fa-solid fa-sun','🗂':'fa-solid fa-folder-tree','📭':'fa-solid fa-inbox','🌐':'fa-solid fa-globe','🔀':'fa-solid fa-shuffle','🖼':'fa-solid fa-image','🔊':'fa-solid fa-volume-high','✋':'fa-solid fa-hand','✍':'fa-solid fa-pen','🗞':'fa-solid fa-newspaper','❗':'fa-solid fa-exclamation','👋':'fa-solid fa-hand','👀':'fa-solid fa-eye','🙋':'fa-solid fa-hand','✂':'fa-solid fa-scissors','🔇':'fa-solid fa-volume-xmark','🐢':'fa-solid fa-turtle','💯':'fa-solid fa-hundred-points','🤔':'fa-solid fa-face-thinking'});
var KEYS=Object.keys(MAP).sort(function(a,b){return b.length-a.length});
var SEL='h1,h2,h3,h4,button,label,a.chip,.btn,summary';
var SKIP='.pm,.di,.dmi,.ttl,.bub,[contenteditable]';
function clean(s){return String(s||'').replace(/\uFE0F/g,'')}
function fa(c){var i=document.createElement('i');i.className=c;i.setAttribute('aria-hidden','true');return i}
function fix(tn){
  var d=clean(tn.data);
  for(var k=0;k<KEYS.length;k++){
    var key=KEYS[k];
    if(d.indexOf(key)===0){
      var rest=d.slice(key.length).replace(/^\s+/,'');
      tn.parentNode.insertBefore(fa(MAP[key]),tn);
      tn.data=(rest?' ':'')+rest;
      return;
    }
  }
}
function scan(el){
  if(!el||el.nodeType!==1)return;
  var list=el.matches&&el.matches(SEL)?[el]:[];
  if(el.querySelectorAll)list=list.concat([].slice.call(el.querySelectorAll(SEL)));
  list.forEach(function(c){
    if(c.closest&&c.closest(SKIP))return;
    [].slice.call(c.childNodes).forEach(function(n){
      if(n.nodeType===3)fix(n);
      else if(n.nodeType===1&&/^(SPAN|B|STRONG|EM)$/.test(n.tagName)&&!n.querySelector(SEL))[].slice.call(n.childNodes).forEach(function(x){if(x.nodeType===3)fix(x)});
    });
  });
}
window.MSI={map:MAP,scan:scan,fa:fa};
function start(){
  scan(document.body);
  new MutationObserver(function(ms){ms.forEach(function(m){
    if(m.type==='childList')[].slice.call(m.addedNodes).forEach(scan);
    else if(m.target&&m.target.parentNode)scan(m.target.parentNode);
  })}).observe(document.body,{childList:true,subtree:true,characterData:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
