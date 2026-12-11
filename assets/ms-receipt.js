/* Struk digital Mindspace (PNG) — dibuat di browser, tanpa data dikirim ke mana pun. */
(function(){
  function rp(n){return 'Rp '+Number(n||0).toLocaleString('id-ID')}
  function tgl(s){var d=s?new Date(s):new Date();return isNaN(d)?'-':d.toLocaleString('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}
  function draw(t){
    var W=720,H=900,c=document.createElement('canvas');c.width=W*2;c.height=H*2;var x=c.getContext('2d');x.scale(2,2);
    var g=x.createLinearGradient(0,0,W,260);g.addColorStop(0,'#7c3aed');g.addColorStop(1,'#06b6d4');
    x.fillStyle='#0b0a18';x.fillRect(0,0,W,H);x.fillStyle=g;x.fillRect(0,0,W,210);
    x.fillStyle='#fff';x.font='800 34px system-ui,Segoe UI,Arial';x.fillText('Mindspace Studio',48,88);
    x.font='600 22px system-ui,Segoe UI,Arial';x.fillText('Struk Pembayaran Digital',48,124);
    x.font='700 20px system-ui,Segoe UI,Arial';x.fillText('No. '+(t.no||'-'),48,170);
    x.fillStyle='#34d399';x.font='800 26px system-ui,Segoe UI,Arial';x.fillText('✔ LUNAS',48,282);
    var rows=[['Tanggal',tgl(t.date)],['Device ID',t.device||'-'],['Paket',(t.paket? t.paket+' hari':'-')],['Metode',t.method||'QRIS'],['Referensi',t.ref||'-']];
    var y=340;x.font='500 22px system-ui,Segoe UI,Arial';
    rows.forEach(function(r){x.fillStyle='#94a3b8';x.fillText(r[0],48,y);x.fillStyle='#fff';x.textAlign='right';x.fillText(String(r[1]).slice(0,34),W-48,y);x.textAlign='left';y+=58;
      x.strokeStyle='#ffffff18';x.beginPath();x.moveTo(48,y-36);x.lineTo(W-48,y-36);x.stroke()});
    x.fillStyle='#94a3b8';x.font='600 22px system-ui,Segoe UI,Arial';x.fillText('Total Dibayar',48,y+30);
    x.fillStyle='#67e8f9';x.font='900 52px system-ui,Segoe UI,Arial';x.fillText(rp(t.amount),48,y+96);
    x.fillStyle='#64748b';x.font='500 18px system-ui,Segoe UI,Arial';
    x.fillText('Struk ini dibuat otomatis oleh sistem dan sah tanpa tanda tangan.',48,H-72);x.fillText('minduniverse.id',48,H-42);
    return c;
  }
  window.MSReceipt={
    png:function(t,name){var c=draw(t),a=document.createElement('a');a.download=(name||('struk-'+(t.no||'mindspace')))+'.png';a.href=c.toDataURL('image/png');document.body.appendChild(a);a.click();a.remove()}
  };
})();
