// Cache only Summit's static build. Never intercept other projects on this host.
const scope = new URL(self.registration.scope)
const prefix = 'summit:' + scope.pathname + ':'
const cache = prefix + 'v2'
const assets = ['./','./index.html','./styles.css','./app.js','./starter.js','./chart.js',
  './model.js','./icons.js','./manifest.webmanifest','./assets/logo.svg','./assets/summit.webp',
  './assets/400Regular.woff','./assets/700Bold.woff','./assets/app-180.png','./assets/app-192.png','./assets/app-512.png']
const allowed = new Set(assets.map(p => new URL(p,scope).href))
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cache).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names
    .filter(n=>n.startsWith(prefix)&&n!==cache).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const r=event.request
  if(r.method!=='GET')return
  const url=new URL(r.url)
  url.search=''
  if(!allowed.has(url.href))return
  event.respondWith((async()=>{
    const c=await caches.open(cache)
    try{
      const response=await fetch(r)
      if(response.ok&&!response.redirected)await c.put(url.href,response.clone()).catch(()=>{})
      if(response.status>=500)return (await c.match(url.href))||response
      return response
    }catch{return (await c.match(url.href))||Response.error()}
  })())
})
