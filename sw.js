const CACHE='block-city-heat-rev18';
const CORE=['./','./index.html','./game.js','./manifest.webmanifest','./offline.html','./engine3d.js','./vendor/three.module.min.js','./vendor/three.core.min.js'];
self.addEventListener('install',event=>{event.waitUntil((async()=>{const c=await caches.open(CACHE);for(const path of CORE){try{await c.add(path)}catch(e){}}await self.skipWaiting()})())});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('block-city-heat-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})())});
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET')return;
 const u=new URL(r.url);if(u.origin!==self.location.origin)return;
 const isGame=u.pathname.endsWith('/game.js');
 if(isGame){event.respondWith((async()=>{const c=await caches.open(CACHE);try{const fresh=await fetch(r);if(fresh.ok)await c.put('./game.js',fresh.clone());return fresh}catch(e){return await c.match('./game.js')||new Response('Offline game file is not cached yet.',{status:503})}})());return}
 if(r.mode==='navigate'){event.respondWith((async()=>{try{const fresh=await fetch(r);const c=await caches.open(CACHE);if(fresh.ok)await c.put('./index.html',fresh.clone());return fresh}catch(e){return await caches.match('./index.html')||await caches.match('./offline.html')}})());return}
 event.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(r);if(hit)return hit;try{const fresh=await fetch(r);if(fresh.ok)c.put(r,fresh.clone());return fresh}catch(e){return hit||Response.error()}})());
});