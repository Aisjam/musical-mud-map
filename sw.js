'use strict';
const CACHE='musical-mud-map-v1.3.0';
const FILES=['./','./index.html','./style.css?v=1.3.0','./theory.js?v=1.3.0','./app.js?v=1.3.0','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/tabler.svg?v=1.3.0','./assets/fonts/manrope-400.woff?v=1.3.0','./assets/fonts/manrope-700.woff?v=1.3.0'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('musical-mud-map-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));
  }else{
    event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request)));
  }
});
