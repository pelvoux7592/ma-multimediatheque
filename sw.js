/* Ma Bibliothèque : fonctionnement hors ligne. Les livres ne passent jamais ici (ils restent dans IndexedDB). */
const VERSION='mb-7.1.1';
const CORE=['./','index.html','app.css','app.js','i18n.js','i18n-data.js','zxing.min.js','manifest.json',
  'icons/icon-192.png','icons/apple-touch-icon.png','manuel/',
  'fonts/inter-latin-400-normal.woff2','fonts/inter-latin-500-normal.woff2','fonts/inter-latin-600-normal.woff2',
  'fonts/jetbrains-mono-latin-500-normal.woff2','fonts/young-serif-latin-400-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return; /* recherches Internet : jamais en cache */
  const page=r.mode==='navigate';
  /* le manuel (manuel/) est une autre page : gardé sous sa propre adresse, jamais à la place de l'appli */
  const key=page&&!/\/manuel\//.test(u.pathname)?'index.html':r;
  /* page : réseau d'abord (mises à jour), sinon cache ; fichiers : cache d'abord, rafraîchi en arrière-plan */
  e.respondWith(caches.open(VERSION).then(async c=>{
    const hit=await c.match(key,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res&&res.ok)c.put(key,res.clone());return res}).catch(()=>null);
    if(page){const n=hit?await Promise.race([net,new Promise(ok=>setTimeout(()=>ok(null),4000))]):await net;return n||hit||Response.error()}
    if(hit){e.waitUntil(net);return hit}
    return (await net)||Response.error();
  }));
});
