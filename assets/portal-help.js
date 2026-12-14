/* MindHUB Portal — Pusat Bantuan & Tiket Dukungan (user) + Antrean Tiket (admin) */
(function(){
'use strict';
const P=window.P,h=P.h,$=P.$,R=P.register,MAIL='support@minduniverse.id';
const ST={open:['Terbuka','wa'],in_progress:['Diproses','ok'],waiting_user:['Menunggu Anda','wa'],resolved:['Selesai','ok'],closed:['Ditutup','']};
const pill=s=>`<span class="pill ${(ST[s]||[0,''])[1]}">${h((ST[s]||[s])[0])}</span>`;
const CAT={umum:'Umum',lisensi:'Lisensi',pembayaran:'Pembayaran',userscript:'Userscript',akun:'Akun',backup:'Backup',saran:'Saran'};
const FAQ0=[
['Bagaimana cara menautkan Device ID?','Buka userscript di halaman SIPGN, salin Device ID dari panel, lalu tautkan di menu Layanan Saya.'],
['Lisensi saya belum aktif setelah membayar.','Pembayaran QRIS dikonfirmasi admin setelah dicocokkan dengan mutasi. Jika lebih dari 1 jam, buat tiket kategori Pembayaran dan sertakan bukti bayar.'],
['Bagaimana cara memperpanjang masa aktif?','Buka Layanan Saya atau halaman Pembayaran, pilih paket, dan bayar dengan QRIS. Device ID akan terisi otomatis.'],
['Userscript tidak mengisi form dengan benar.','Buka tab Asisten AI di userscript lalu pilih "Diagnosa Form", atau periksa Kesehatan Skrip. Pastikan versi userscript terbaru.'],
['Bagaimana memindahkan lisensi ke perangkat baru?','Buat tiket kategori Lisensi dengan Device ID lama dan baru. Admin akan memindahkannya setelah verifikasi.'],
['Bagaimana memulihkan data dari backup cloud?','Buka Backup Cloud, pilih versi, lalu Pulihkan. Setiap backup menyimpan beberapa versi.'],
['Lupa password.','Di halaman login pilih "Lupa password", masukkan email, dan ikuti kode OTP yang dikirim.'],
['Apakah data saya aman?','Data KPM disimpan terenkripsi di perangkat. Backup cloud hanya dapat diakses akun Anda.']];
const FAQ=(P.FAQ&&P.FAQ.length?P.FAQ:FAQ0);P.FAQ=FAQ;
const ago=P.ago;
const link=(s)=>'mailto:'+MAIL+'?subject='+encodeURIComponent(s||'Bantuan MindHUB')+'&body='+encodeURIComponent('Username: @'+(P.user&&P.user.username||'')+'\n\nJelaskan masalah Anda:\n');

async function openTicket(id,staff){
  const o=P.modal('<div class="empty">Memuat…</div>');
  let timer=null,sure=false;
  const paint=async()=>{
    let d;try{d=await P.capi('ticket_get',{id})}catch(e){const m=$('.modal',o);if(m)m.innerHTML='<div class="note er">'+h(e.message)+'</div>';return}
    const t=d.ticket,m=$('.modal',o);if(!m){clearInterval(timer);return}
    const closed=t.status==='closed';
    m.innerHTML=`<h2>${h(t.subject)}</h2><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px"><span class="mono mu">${h(t.code)}</span>${pill(t.status)}<span class="pill">${h(CAT[t.category]||t.category)}</span><span class="pill ${t.priority==='tinggi'?'er':''}">${h(t.priority)}</span>${staff?`<span class="mu">@${h(t.username)} · ${h(t.email||'-')}</span>`:`<span class="mu">${d.admin_online?'🟢 Admin online':'⚪ Admin offline — dibalas saat online'}</span>`}</div>
    <div style="max-height:42vh;overflow:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:12px" id="tk-msgs">${d.messages.map(x=>`<div class="li" style="align-items:flex-start;${x.internal?'border:1px dashed var(--wa);':''}${x.author_role==='admin'?'background:rgba(99,102,241,.08);':''}"><div style="flex:1"><small class="mu">${x.author_role==='system'?'⚙️ Sistem':(x.author_role==='admin'?'🛠️ Admin':'👤 ')+h(x.author_name||'')}${x.internal?' · catatan internal':''} · ${h(ago(x.created_at))}</small><div style="white-space:pre-wrap;margin-top:3px">${h(x.body)}</div></div></div>`).join('')}</div>
    ${closed?`<div class="note">Tiket ditutup${t.rating?' · penilaian '+t.rating+'/5':''}.</div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn g" data-x="close">Tutup</button>${staff?'':'<button class="btn" data-x="reopen">Buka ulang</button>'}${staff?'<button class="btn" data-x="reopen">Buka ulang</button>':''}</div>`:
    `<textarea class="in" id="tk-msg" rows="3" placeholder="${staff?'Tulis balasan…':'Tulis balasan…'}"></textarea>
    <div class="row" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap;gap:8px"><div class="row" style="gap:6px;flex-wrap:wrap">${staff?`<select class="in" id="tk-st" style="width:auto"><option value="waiting_user">Menunggu pengguna</option><option value="in_progress">Diproses</option><option value="resolved">Selesai</option></select><label class="mu" style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="tk-int"> Catatan internal</label>`:`<button class="btn g s" data-x="userclose">Selesai, tutup tiket</button>`}</div><div class="row" style="gap:6px">${staff?`<button class="btn g s" data-x="closeadm">${sure?'Yakin tutup?':'Tutup tiket'}</button>`:''}<button class="btn" data-x="send">Kirim</button></div></div>`}`;
    const act=async(fn)=>{try{await fn();paint();P.loadBell&&P.loadBell()}catch(e){P.toast(e.message,'er')}};
    m.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>P.busy(b,()=>act(async()=>{
      const x=b.dataset.x;
      if(x==='close'){P.closeModal();clearInterval(timer);return}
      if(x==='send'){const msg=$('#tk-msg',m).value.trim();if(msg.length<2){P.toast('Tulis pesan dahulu','er');return}await P.capi('ticket_reply',{id,message:msg,internal:staff&&$('#tk-int',m).checked,status:staff?$('#tk-st',m).value:undefined});P.toast('Terkirim','ok')}
      else if(x==='userclose'){const r=prompt('Beri penilaian layanan 1-5 (kosongkan untuk lewati):','5');await P.capi('ticket_set_status',{id,status:'closed',rating:r?Number(r):undefined});P.toast('Tiket ditutup','ok')}
      else if(x==='closeadm'){if(!sure){sure=true;return}sure=false;await P.capi('ticket_set_status',{id,status:'closed'});P.toast('Tiket ditutup','ok')}
      else if(x==='reopen'){await P.capi('ticket_set_status',{id,status:'open'});P.toast('Tiket dibuka ulang','ok')}
    })));
    if(staff&&!closed)staffTools(m,t,id,d,paint);
    const box=$('#tk-msgs',m);if(box)box.scrollTop=box.scrollHeight;
  };
  await paint();
  timer=setInterval(()=>{if(!$('#ov')){clearInterval(timer);return}if(document.activeElement&&document.activeElement.id==='tk-msg'&&document.activeElement.value)return;paint()},30000);
}
async function staffTools(m,t,id,d,paint){
  const ta=$('#tk-msg',m);if(!ta)return;
  const bar=document.createElement('div');bar.className='row';bar.style.cssText='gap:6px;flex-wrap:wrap;margin:8px 0';
  const sla=t.sla;
  bar.innerHTML=`<select class="in" id="tk-can" style="width:auto;max-width:170px"><option value="">💬 Balasan cepat…</option></select><button class="btn g s" id="tk-ai2">✨ Draf AI</button><button class="btn g s" id="tk-as">${t.assigned_to?'👤 '+h(t.assigned_to):'🙋 Tangani'}</button><button class="btn g s" id="tk-mg">🔗 Gabung</button>${sla?`<span class="pill ${sla.breach?'er':''}">SLA ${sla.breach?'terlewat':'sisa '+h(String(sla.hours_left))+' jam'}</span>`:''}`;
  ta.parentNode.insertBefore(bar,ta);
  let can=[];try{can=(await P.capi('canned_list')).replies||[]}catch(e){}
  const sel=$('#tk-can',bar);can.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.title;sel.appendChild(o)});
  sel.onchange=()=>{const c=can.find(x=>String(x.id)===sel.value);if(c)ta.value=(ta.value?ta.value+'\n':'')+c.body.replace(/\{nama\}/g,t.username||'')};
  $('#tk-ai2',bar).onclick=e=>P.busy(e.target,()=>P.try(async()=>{const msgs=(d.messages||[]).filter(x=>!x.internal).slice(-6).map(x=>(x.author_role==='admin'?'Admin: ':'Pengguna: ')+x.body).join('\n');
    const r=await P.askAI('Tulis draf balasan dukungan yang sopan, singkat, dan jelas dalam bahasa Indonesia untuk tiket ini. Jangan menjanjikan hal yang tidak pasti. Hanya tulis isi balasan.\nJudul: '+t.subject+'\n'+msgs);ta.value=typeof r==='string'?r:(r&&r.text)||'';P.toast('Draf AI siap — periksa sebelum kirim','ok')}));
  $('#tk-as',bar).onclick=e=>P.busy(e.target,()=>P.try(async()=>{await P.capi('ticket_assign',{id,to:t.assigned_to?'':P.user.username});P.toast('Diperbarui','ok');paint()}));
  $('#tk-mg',bar).onclick=e=>P.busy(e.target,()=>P.try(async()=>{const c=prompt('Gabungkan tiket ini ke kode tiket (mis. TKT-XXXXXX):');if(!c)return;const l=await P.capi('admin_ticket_list',{q:c.trim()});const x=(l.tickets||[]).find(z=>z.code.toLowerCase()===c.trim().toLowerCase());if(!x)throw new Error('Tiket tujuan tidak ditemukan');await P.capi('ticket_merge',{id,into:x.id});P.toast('Tiket digabung','ok');P.closeModal()}));
}
P.openTicket=openTicket;

P.nav.push({id:'help',icon:'🛟',label:'Pusat Bantuan',group:'Akun'});
R('help',{title:'Pusat Bantuan',async render(pg,tk){
  const [st,lst]=await Promise.all([P.capi('support_status').catch(()=>({})),P.capi('ticket_list').catch(e=>({err:e.message,tickets:[]}))]);if(P.stale(tk))return;
  const T=lst.tickets||[];
  pg.innerHTML=`<div class="card" style="margin-bottom:14px"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px"><div><h3 style="margin:0">🛟 Pusat Bantuan</h3><p class="mu" style="margin-top:4px">Cari jawaban cepat, atau buat tiket. ${st.admin_online?'🟢 <b>Admin sedang online</b> — balasan biasanya lebih cepat.':'⚪ Admin sedang offline — tiket dibalas saat admin online.'}</p></div><a class="btn g" href="${h(link())}">✉️ ${MAIL}</a></div></div>
  <div class="grid g2"><div class="card"><h3>❓ Pertanyaan umum</h3><input class="in" id="fq" placeholder="Cari pertanyaan…" style="margin-bottom:10px"><div id="fql"></div></div>
  <div class="card"><h3>📝 Buat tiket baru</h3>${lst.err?`<div class="note er">${h(lst.err)}</div>`:''}<label class="f">Kategori</label><select class="in" id="tk-cat">${Object.entries(CAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><label class="f">Prioritas</label><select class="in" id="tk-pri"><option value="rendah">Rendah</option><option value="normal" selected>Normal</option><option value="tinggi">Tinggi (layanan terhenti)</option></select><label class="f">Device ID (opsional)</label><input class="in mono" id="tk-dev" placeholder="Jika terkait perangkat"><label class="f">Judul</label><input class="in" id="tk-sub" maxlength="120" placeholder="Ringkas masalah Anda"><label class="f">Penjelasan</label><textarea class="in" id="tk-body" rows="4" placeholder="Apa yang terjadi, kapan, dan langkah yang sudah dicoba?"></textarea><div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap"><button class="btn" id="tk-go">Kirim tiket</button><button class="btn g" id="tk-ai">✨ Tanya AI dulu</button></div><div id="tk-out" style="margin-top:8px"></div></div></div>
  <div class="card" style="margin-top:14px"><h3>🎫 Tiket saya</h3>${T.length?T.map(t=>`<div class="li" data-tk="${t.id}" style="cursor:pointer"><div style="flex:1"><b>${h(t.subject)}</b><div class="mu"><span class="mono">${h(t.code)}</span> · ${h(CAT[t.category]||t.category)} · diperbarui ${h(ago(t.updated_at))}</div></div>${pill(t.status)}</div>`).join(''):'<div class="empty">Belum ada tiket.</div>'}</div>`;
  const paintFaq=q=>{q=(q||'').toLowerCase();const L=FAQ.filter(f=>!q||(f[0]+f[1]).toLowerCase().includes(q));$('#fql',pg).innerHTML=L.length?L.map(f=>`<details style="padding:8px 0;border-bottom:1px solid var(--bd)"><summary style="cursor:pointer;font-weight:700">${h(f[0])}</summary><p class="mu" style="margin-top:6px">${h(f[1])}</p></details>`).join(''):`<div class="empty">Tidak ada hasil. Buat tiket di samping.</div>`};
  let fqInit='';try{fqInit=sessionStorage.getItem('ms_faq_q')||'';sessionStorage.removeItem('ms_faq_q')}catch(e){}
  if(fqInit)$('#fq',pg).value=fqInit;
  paintFaq(fqInit);$('#fq',pg).oninput=e=>paintFaq(e.target.value);
  try{const pf=JSON.parse(sessionStorage.getItem('ms_tk_prefill')||'null');if(pf){sessionStorage.removeItem('ms_tk_prefill');if(pf.category)$('#tk-cat',pg).value=pf.category;if(pf.subject)$('#tk-sub',pg).value=pf.subject;if(pf.message)$('#tk-body',pg).value=pf.message}}catch(e){}
  pg.querySelectorAll('[data-tk]').forEach(el=>el.onclick=()=>openTicket(el.dataset.tk,false));
  $('#tk-ai',pg).onclick=()=>{const q=$('#tk-sub',pg).value.trim()||'Saya butuh bantuan';try{sessionStorage.setItem('ms_aiq',q+'. '+$('#tk-body',pg).value.trim())}catch(e){}P.go('assistant')};
  $('#tk-go',pg).onclick=e=>P.busy(e.target,()=>P.try(async()=>{const d=await P.capi('ticket_create',{category:$('#tk-cat',pg).value,priority:$('#tk-pri',pg).value,device_id:$('#tk-dev',pg).value.trim(),subject:$('#tk-sub',pg).value.trim(),message:$('#tk-body',pg).value.trim()});P.toast('Tiket '+d.ticket.code+' terkirim','ok');P.render()},$('#tk-out',pg)));
}});

/* ---------- ADMIN ---------- */
const isA=()=>P.isAdmin();
P.nav.push({id:'tickets',icon:'🎫',label:'Tiket Bantuan',group:'Admin',role:isA});
let pingT=null;
const startPing=()=>{if(pingT||!P.isAdmin())return;const f=()=>{if(P.user&&P.isAdmin()&&!document.hidden)P.capi('admin_support_ping').catch(()=>{})};f();pingT=setInterval(f,60000)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)startPing()});
setInterval(startPing,5000);
R('tickets',{title:'Tiket Bantuan',role:isA,async render(pg,tk){
  const flt=P._tkf||'active';
  const d=await P.capi('admin_ticket_list',flt==='mine'?{mine:true,status:'active'}:{status:flt==='all'?undefined:flt});if(P.stale(tk))return;
  const S=d.stats||{},T=d.tickets||[];
  pg.innerHTML=`<div class="grid g3 keep" style="margin-bottom:14px"><div class="card stat"><small>Terbuka</small><b>${S.open||0}</b></div><div class="card stat"><small>Diproses / menunggu</small><b>${(S.in_progress||0)+(S.waiting_user||0)}</b></div><div class="card stat"><small>Respons pertama</small><b>${d.avg_first_response_min==null?'-':d.avg_first_response_min+' mnt'}</b></div></div>
  <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px"><h3 style="margin:0">🎫 Antrean tiket${d.avg_rating?` · ⭐ ${d.avg_rating}`:''}</h3><select class="in" id="tf" style="width:auto">${[['active','Aktif'],['mine','Tiket saya'],['open','Terbuka'],['in_progress','Diproses'],['waiting_user','Menunggu pengguna'],['resolved','Selesai'],['closed','Ditutup'],['all','Semua']].map(x=>`<option value="${x[0]}" ${x[0]===flt?'selected':''}>${x[1]}</option>`).join('')}</select></div>
  ${T.length?T.map(t=>`<div class="li" data-tk="${t.id}" style="cursor:pointer"><div style="flex:1"><b>${h(t.subject)}</b><div class="mu"><span class="mono">${h(t.code)}</span> · @${h(t.username)} · ${h(CAT[t.category]||t.category)}${t.priority==='tinggi'?' · 🔥 tinggi':''} · ${h(ago(t.updated_at))}</div></div>${t.sla&&t.sla.state!=='ok'?`<span class="pill er">SLA ${t.sla.state==='breach'?'terlewat':'hampir'}</span>`:''}${t.assigned_to?`<span class="pill">@${h(t.assigned_to)}</span>`:''}${pill(t.status)}</div>`).join(''):'<div class="empty">Tidak ada tiket.</div>'}</div>`;
  $('#tf',pg).onchange=e=>{P._tkf=e.target.value;P.render()};
  pg.querySelectorAll('[data-tk]').forEach(el=>el.onclick=()=>openTicket(el.dataset.tk,true));
}});
})();
