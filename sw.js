const V='beaty-v53';
// len to, čo appka naozaj potrebuje na prvé spustenie; MP3 zvuky prírody sa uložia až pri prvom použití
const F=['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png','./audio/silence.wav','./img/figure.png','./fonts/cormorant-latin-400-normal.woff2','./fonts/cormorant-latin-500-normal.woff2','./fonts/cormorant-latin-400-italic.woff2','./fonts/inter-latin-400-normal.woff2','./fonts/inter-latin-500-normal.woff2','./fonts/cormorant-latin-ext-400-normal.woff2','./fonts/cormorant-latin-ext-500-normal.woff2','./fonts/cormorant-latin-ext-400-italic.woff2','./fonts/inter-latin-ext-400-normal.woff2','./fonts/inter-latin-ext-500-normal.woff2'];
const NAV_TIMEOUT=4000;
// jeden chýbajúci súbor nezablokuje inštaláciu
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(F.map(u=>fetch(u,{cache:'reload'}).then(r=>{if(r.ok)return c.put(u,r)}).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.indexOf('beaty-')===0&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const okToCache=r=>r&&r.ok&&r.status===200&&r.type==='basic';
function put(e,req,r){if(okToCache(r)){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(req,c)).catch(()=>{}))}return r}
// odpoveď 206 z uloženého súboru (len keď je appka offline)
async function rangeFromCache(req){
  const r=await caches.match(req.url,{ignoreSearch:true});if(!r)return Response.error();
  const b=await r.blob(),m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');
  let s=m&&m[1]!==''?+m[1]:0,en=m&&m[2]!==''?+m[2]:b.size-1;
  if(m&&m[1]===''&&m[2]!==''){s=Math.max(0,b.size-+m[2]);en=b.size-1}
  en=Math.min(en,b.size-1);if(s>en)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}});
  return new Response(b.slice(s,en+1),{status:206,headers:{'Content-Type':r.headers.get('Content-Type')||b.type||'application/octet-stream','Content-Range':'bytes '+s+'-'+en+'/'+b.size,'Content-Length':String(en-s+1),'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const u=new URL(req.url);if(u.origin!==location.origin)return;
  // samostatné stránky (kniha, mini stránky) nechávame úplne na sieti
  if(/^\/(book|528|calm)(\/|$)/.test(u.pathname))return;
  // zvuk (Range) ide vždy na sieť, aby prehrávač dostal 206; offline sa poskladá z cache
  if(req.headers.has('range')){e.respondWith(fetch(req).catch(()=>rangeFromCache(req)));return}
  const html=req.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('.html');
  if(html){
    e.respondWith(new Promise(res=>{
      let done=false;const fallback=()=>caches.match(req,{ignoreSearch:true}).then(c=>c||caches.match('./index.html'));
      const t=setTimeout(()=>{fallback().then(c=>{if(c&&!done){done=true;res(c)}})},NAV_TIMEOUT);
      fetch(req).then(r=>{put(e,req,r);if(!done){done=true;clearTimeout(t);res(r)}}).catch(()=>{clearTimeout(t);fallback().then(c=>{if(!done){done=true;res(c||Response.error())}})});
    }));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(r=>r||fetch(req).then(r2=>put(e,req,r2))));
});
