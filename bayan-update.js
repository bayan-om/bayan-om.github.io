'use strict'
// Use the production installer, asset list, cache key and fetch handler unchanged.
// The normal entry point registers sw.js again after this one-off transition.
importScripts('./sw.js')
self.addEventListener('message',event=>{
  if(event.data?.type!=='BAYAN_ACTIVATE_READY' || !event.source?.url)return
  const clientUrl=new URL(event.source.url)
  if(clientUrl.origin!==self.location.origin || clientUrl.pathname!==new URL('./update.html',self.location.href).pathname)return
  event.waitUntil(self.skipWaiting())
})
