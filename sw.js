'use strict'
const base=new URL('./',self.location.href)
const family='bayan-pages:'+base.pathname+':'
const cacheName=family+'43d47eeb0f6b33bc'
const pages=["cover.svg","icons/any-192.png","icons/any-512.png","icons/bayan-691f4f6d-180.png","icons/bayan-80bbfd96-32.png","icons/maskable-192.png","icons/maskable-512.png","icons-license.txt","index-bundle.js","index.html","lesson-tools.js","manifest.webmanifest","mark.svg","poet-bundle.js","poet.html","pwa.js","tajawal-arabic-400-normal.woff2","tajawal-arabic-500-normal.woff2","tajawal-arabic-700-normal.woff2","tajawal-arabic-800-normal.woff2","tajawal-latin-400-normal.woff2","tajawal-latin-500-normal.woff2","tajawal-latin-700-normal.woff2","tajawal-latin-800-normal.woff2","Tajawal-LICENSE.txt","vendor/slides-license.txt","vendor/slides.js","vendor/word-license.txt","vendor/word.js","intro/m1-12.mp3","intro/m1-22.mp3","intro/m1-24.mp3","intro/m1-28.mp3","intro/m1-32.mp3","intro/m1-38.mp3","intro/m1-42.mp3","intro/m1-47.mp3","intro/m1-55.mp3","intro/m1-63.mp3","intro/m1-65.mp3","intro/m1-72.mp3","intro/m1-76.mp3","intro/m1-81.mp3","intro/m1-86.mp3","intro/m1-89.mp3","intro/m1-91.mp3","intro/m1-100.mp3","intro/m1-104.mp3","intro/m1-107.mp3","intro/m1-115.mp3","intro/m1-120.mp3","intro/m1-122.mp3","intro/m1-124.mp3","intro/m1-126.mp3","intro/m1-129.mp3","intro/m1-132.mp3","intro/m1-138.mp3","intro/m1-143.mp3","intro/m1-146.mp3","intro/m1-150.mp3","intro/m1-153.mp3","intro/m1-159.mp3","intro/m1-161.mp3","intro/f1-14.mp3","intro/f1-23.mp3","intro/f1-33.mp3","intro/f1-41.mp3","intro/f1-48.mp3","intro/f1-53.mp3","intro/f1-57.mp3","intro/f1-66.mp3","intro/f1-68.mp3","intro/f1-70.mp3","intro/f1-77.mp3","intro/f1-86.mp3","intro/f1-93.mp3","intro/f1-106.mp3","intro/f1-110.mp3","intro/f1-115.mp3","intro/m2-12.mp3","intro/m2-16.mp3","intro/m2-24.mp3","intro/m2-30.mp3","intro/m2-34.mp3","intro/m2-38.mp3","intro/m2-43.mp3","intro/m2-49.mp3","intro/m2-52.mp3","intro/m2-55.mp3","intro/m2-60.mp3","intro/m2-66.mp3","intro/m2-68.mp3","intro/m2-72.mp3","intro/m2-76.mp3","intro/m2-82.mp3","intro/m2-88.mp3","intro/m2-91.mp3","intro/m2-96.mp3","intro/m2-100.mp3","intro/m2-108.mp3","intro/m2-114.mp3","intro/m2-117.mp3","intro/m2-121.mp3","intro/m2-124.mp3","intro/m2-130.mp3","intro/m2-132.mp3","intro/m2-136.mp3","intro/m2-138.mp3","intro/m2-140.mp3","intro/m2-142.mp3","intro/m2-144.mp3","intro/m2-146.mp3","intro/f2-124.mp3","intro/f2-134.mp3","intro/f2-146.mp3","intro/f2-155.mp3","intro/f2-165.mp3","intro/f2-176.mp3","intro/f2-181.mp3","intro/f2-188.mp3","intro/f2-198.mp3","intro/f2-200.mp3","intro/f2-212.mp3","intro/f2-223.mp3","intro/f2-232.mp3","intro/f2-236.mp3","intro/f2-239.mp3","intro/f2-246.mp3","intro/f2-251.mp3","voice/1.mp3","voice/2.mp3","voice/3.mp3","voice/4.mp3","voice/5.mp3","voice/6.mp3","voice/7.mp3","voice/8.mp3","voice/9.mp3","voice/10.mp3","voice/11.mp3","voice/12.mp3","voice/13.mp3","voice/14.mp3","voice/15.mp3","voice/16.mp3","voice/17.mp3","voice/18.mp3","voice/19.mp3","media/dialogue-a.wav","media/dialogue-b.wav","media/mountain-a.wav","media/mountain-b.wav","vendor/identity.js","films/index.html","films/stills/m1-16-wide.jpg","films/stills/m2-16-wide.jpg","films/stills/f1-14-wide.jpg","films/stills/m2-117-wide.jpg","banks/m1-12.js","banks/m1-16.js","banks/m1-22.js","banks/m1-24.js","banks/m1-28.js","banks/m1-32.js","banks/m1-38.js","banks/m1-42.js","banks/m1-47.js","banks/m1-55.js","banks/m1-63.js","banks/m1-65.js","banks/m1-72.js","banks/m1-76.js","banks/m1-81.js","banks/m1-86.js","banks/m1-89.js","banks/m1-91.js","banks/m1-100.js","banks/m1-104.js","banks/m1-107.js","banks/m1-115.js","banks/m1-120.js","banks/m1-122.js","banks/m1-124.js","banks/m1-126.js","banks/m1-129.js","banks/m1-132.js","banks/m1-138.js","banks/m1-143.js","banks/m1-146.js","banks/m1-150.js","banks/m1-153.js","banks/m1-159.js","banks/m1-161.js","banks/f1-14.js","banks/f1-23.js","banks/f1-33.js","banks/f1-41.js","banks/f1-48.js","banks/f1-53.js","banks/f1-57.js","banks/f1-66.js","banks/f1-68.js","banks/f1-70.js","banks/f1-77.js","banks/f1-86.js","banks/f1-93.js","banks/f1-106.js","banks/f1-110.js","banks/f1-115.js","banks/m2-12.js","banks/m2-16.js","banks/m2-24.js","banks/m2-30.js","banks/m2-34.js","banks/m2-38.js","banks/m2-43.js","banks/m2-49.js","banks/m2-52.js","banks/m2-55.js","banks/m2-60.js","banks/m2-66.js","banks/m2-68.js","banks/m2-72.js","banks/m2-76.js","banks/m2-82.js","banks/m2-88.js","banks/m2-91.js","banks/m2-96.js","banks/m2-100.js","banks/m2-108.js","banks/m2-114.js","banks/m2-117.js","banks/m2-121.js","banks/m2-124.js","banks/m2-130.js","banks/m2-132.js","banks/m2-136.js","banks/m2-138.js","banks/m2-140.js","banks/m2-142.js","banks/m2-144.js","banks/m2-146.js","banks/f2-124.js","banks/f2-134.js","banks/f2-146.js","banks/f2-155.js","banks/f2-165.js","banks/f2-176.js","banks/f2-181.js","banks/f2-188.js","banks/f2-198.js","banks/f2-200.js","banks/f2-212.js","banks/f2-223.js","banks/f2-232.js","banks/f2-236.js","banks/f2-239.js","banks/f2-246.js","banks/f2-251.js"].map(file=>new URL(file,base).href)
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
 // Only the teacher's chosen film is requested, the catalogue stays lightweight.
 const clip=!url.search&&/^films\/([mf][12]-\d+)\.mp4$/.exec(url.pathname.slice(base.pathname.length))
 const movie=clip&&pages.includes(new URL('banks/'+clip[1]+'.js',base).href)
 if(!movie&&!pages.includes(url.href))return
 e.respondWith(caches.open(cacheName).then(async c=>{
  let hit=await c.match(url.href)
  if(!hit&&movie){
   // Never keep a partial range as a full movie.
   const response=await fetch(url.href,{cache:'no-store',credentials:'same-origin'})
   if(response.status!==200||!/^video\/mp4\b/i.test(response.headers.get('Content-Type')||''))return response
   if(!/no-store/i.test(response.headers.get('Cache-Control')||'')){
    try{await c.put(url.href,response.clone())}catch{/* Allow playback when storage is full. */}
   }
   hit=response
  }
  if(!hit)return fetch(e.request)
  const r=/^bytes=(\d*)-(\d*)$/.exec(e.request.headers.get('range')||'')
  if(!r||!(/\.(mp3|wav|mp4)$/.test(url.pathname)))return hit
  const body=await hit.blob(),n=body.size
  const a=r[1]?+r[1]:Math.max(0,n-Number(r[2])),b=r[1]&&r[2]?Math.min(n-1,+r[2]):n-1
  if(a>b)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})
  return new Response(body.slice(a,b+1,body.type),{status:206,headers:{
   'Content-Range':'bytes '+a+'-'+b+'/'+n,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes','Content-Type':body.type
  }})
 }))
})
