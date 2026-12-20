const cacheName='tracker-preview-1502';
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(['./','./app.js?v=1502','./layout.css?v=1502','../config.js?v=1410','../rooms.json','../badges.json']);
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==self.location.origin)return;
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const result=await fetch(e.request,{cache:'no-store'});
      if(result.ok)await cache.put(e.request,result.clone()).catch(()=>{});
      return result;
    }catch{
      return await cache.match(e.request)||(e.request.mode==='navigate'?await cache.match('./'):null)||Response.error();
    }
  })());
});
