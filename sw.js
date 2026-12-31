const v='ghi-hop-1'
self.oninstall=e=>e.waitUntil(caches.open(v).then(c=>c.addAll(['./','index.html','main.js','worker.js','app.webmanifest','icon.png','tinyasr.wasm','silero_vad.onnx0.bin','vi.tzf0.bin','vi.tzf1.bin','vi.tzf2.bin'])))
self.onfetch=e=>e.respondWith(caches.open(v).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))
