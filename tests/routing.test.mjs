// Tautan langsung (refresh / salin tautan) untuk forum, portal, dan admin.
import fs from 'fs';
const R=[];const ok=(n,c)=>R.push((c?'PASS ':'FAIL ')+n);
const v=JSON.parse(fs.readFileSync(new URL('../vercel.json',import.meta.url)));
ok('cleanUrls aktif: rewrite berpola :path* tidak menunjuk .html',v.rewrites.filter(r=>r.source.includes(':path*')).every(r=>!v.cleanUrls||!r.destination.endsWith('.html')));
ok('forum punya rewrite ke /forum',v.rewrites.some(r=>r.source==='/forum/:path*'&&r.destination==='/forum'));
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
// Jalankan skrip 404.html dan forum/index.html dengan lingkungan tiruan.
const store=new Map(),ss={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const script=(f,mark)=>[...read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes(mark));
const run=(code,location,history)=>new Function('location','sessionStorage','history',code)(location,ss,history);
for(const path of ['/forum/post-3-mindhub-forum','/forum/@andi','/forum/members']){
  let to='',shown='';
  run(script('404.html','ms_forum_deep'),{pathname:path,search:'',hash:'',replace:u=>{to=u}},null);
  run(script('forum/index.html','ms_forum_deep'),{pathname:'/forum/'},{replaceState:(a,b,u)=>{shown=u}});
  ok('404 memulihkan '+path,to==='/forum/'&&shown===path&&store.size===0);
}
let moved=false;run(script('404.html','ms_forum_deep'),{pathname:'/tidak-ada',search:'',hash:'',replace:()=>{moved=true}},null);
ok('halaman lain tidak dialihkan ke forum',!moved);
console.log(R.join('\n'));console.log(R.filter(x=>x.startsWith('FAIL')).length+' gagal dari '+R.length);
