// Keeps one complete copy of Summit for offline use. Every file in a copy comes
// from the same build, so a dropped connection can never mix old and new.
// Never intercept other projects on this host.
const build = '93c26b03'
const scope = new URL(self.registration.scope)
const prefix = 'summit:' + scope.pathname + ':'
const cache = prefix + build
const assets = ['./','./index.html','./styles.css','./app.js','./starter.js','./version.js','./chart.js','./climb.js','./calendar.js','./patches.js','./phrases.js','./sound.js',
  './model.js','./icons.js','./icons-solid.js','./manifest.webmanifest','./assets/logo.svg','./assets/summit.webp',
  './assets/400Regular.woff','./assets/700Bold.woff','./assets/app-180.png','./assets/app-192.png','./assets/app-512.png']
const allowed = new Set(assets.map(p => new URL(p,scope).href))
self.addEventListener('install',event=>{
  // Skip the browser's own cache, which may still hold the last build's files.
  event.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(a=>new Request(new URL(a,scope),{cache:'reload'}))))
    // The first release had no Update button to press, so take over from it directly.
    .then(()=>caches.has(prefix+'v2')).then(first=>first&&self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names
    .filter(n=>n.startsWith(prefix)&&n!==cache).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))
})
self.addEventListener('message',event=>{
  if(event.data==='build')event.ports[0]?.postMessage(build)
  if(event.data==='activate')self.skipWaiting()
})
self.addEventListener('fetch',event=>{
  const r=event.request
  if(r.method!=='GET')return
  const url=new URL(r.url)
  url.search='';url.hash=''
  if(!allowed.has(url.href))return
  event.respondWith(caches.open(cache).then(c=>c.match(url.href)).then(hit=>hit||fetch(r)))
})
