const v='ghi-hop-4'
const assets=['./','index.html','main.js','worker.js','app.webmanifest','icon.png','tinyasr.wasm','silero_vad.onnx0.bin','vi.tzf0.bin','vi.tzf1.bin','vi.tzf2.bin']
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(v)
 const old=await caches.open('ghi-hop-3')
 await Promise.all(assets.map(async path=>{
 const cached=/\.bin$|\.wasm$/.test(path)&&await old.match(path)
 const response=cached||await fetch(path,{cache:'reload'})
 if(!response.ok)throw Error(path)
 await cache.put(path,response)
 }))
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const u=new URL(e.request.url)
 if(e.request.method==='GET'&&u.href.startsWith(self.registration.scope))
 e.respondWith(caches.open(v).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
}
