'use strict'
const base=new URL('./',self.location.href)
const family='bayan-pages:'+base.pathname+':'
const cacheName=family+'d17bf1514634da5c'
const pages=["cover.svg", "icons/any-192.png", "icons/any-512.png", "icons/apple-180.png", "icons/icon-32.png", "icons/maskable-192.png", "icons/maskable-512.png", "icons-license.txt", "index-bundle.js", "index.html", "lesson-tools.js", "manifest.webmanifest", "mark.svg", "poet-bundle.js", "poet.html", "pwa.js", "tajawal-arabic-400-normal.woff2", "tajawal-arabic-500-normal.woff2", "tajawal-arabic-700-normal.woff2", "tajawal-arabic-800-normal.woff2", "tajawal-latin-400-normal.woff2", "tajawal-latin-500-normal.woff2", "tajawal-latin-700-normal.woff2", "tajawal-latin-800-normal.woff2", "Tajawal-LICENSE.txt", "vendor/slides-license.txt", "vendor/slides.js", "vendor/word-license.txt", "vendor/word.js"].map(file=>new URL(file,base).href)
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 await c.addAll(pages.map(url=>new Request(url,{cache:'reload',credentials:'same-origin'})))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(family)&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 const url=new URL(e.request.url)
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return
 url.hash=''
 if(url.pathname===base.pathname)url.pathname+='index.html'
 if(e.request.mode==='navigate')url.search=''
 if(!pages.includes(url.href))return
 e.respondWith(caches.open(cacheName).then(async c=>await c.match(url.href)||fetch(e.request)))
})

