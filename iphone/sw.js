/* L'appli marche sans Internet. Une nouvelle version arrive toute seule : elle est prise au lancement suivant. */
const V="teampvp-4.7-d1b1543945",A="../appli/assets/",BASE=["./","index.html","iphone.js","lecteur.js","compare.wasm","dessins.json","dessins.webp","icone.png","manifest.webmanifest",A+"donnees.js",A+"maj.js",A+"moteur.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith("teampvp-")&&k!==V&&k!=="teampvp-images").map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  if(u.pathname.includes("/assets/img/"))return e.respondWith(caches.open("teampvp-images").then(async c=>{const r=await c.match(e.request);if(r)return r;const n=await fetch(e.request);if(n.ok)c.put(e.request,n.clone()).catch(()=>{});return n}));
  e.respondWith(caches.open(V).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)));
});
