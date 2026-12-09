"use strict";
const CACHE="hiep-web-apps-v2.0.0";
const FILES=["./","index.html","app.css","app.js","more.js","advanced.js","records.js","media.js","manifest.webmanifest","icon-192.png","icon-512.png","privacy.html"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("hiep-web-apps-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const u=new URL(e.request.url),root=new URL(self.registration.scope);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;const allowed=FILES.map(f=>new URL(f,root).pathname);if(!allowed.includes(u.pathname)||u.search)return;e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;return fetch(e.request)}))});
