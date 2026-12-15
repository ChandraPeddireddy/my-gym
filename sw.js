const CACHE='my-gym-v37-offline2';
const ASSETS=["./","./index.html","./workout-v21.html","./manifest.webmanifest","./icon.svg",...Array.from({length:8},(_,i)=>"./media/frames-"+i+".js"),...Array.from({length:5},(_,i)=>"./media/swaps-"+i+".js")];
const scope=self.registration.scope;
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(ASSETS.map(p=>new Request(new URL(p,scope),{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('my-gym-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(new URL(scope).pathname))return;
 if(e.request.mode==='navigate'){
   e.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(e.request,{ignoreSearch:true})||await c.match(new URL('./index.html',scope));if(cached)return cached;return fetch(e.request)})());return;
 }
 e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(e.request,{ignoreSearch:true})||fetch(e.request)})());
});