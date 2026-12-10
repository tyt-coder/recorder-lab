// Offline after the first visit: the app's own files are cached; nothing else is ever fetched.
const cacheName = 'recorder-lab-v11'
const assets = ['./','index.html','style.css','app.js','chart.js','motion.js','manifest.webmanifest','icon.svg','icon-180.png','icon-512.png',
  'lib/analysis.js','lib/ask.js','lib/csv.js','lib/dates.js','lib/entry.js','lib/explore.js','lib/insights.js','lib/stats.js','lib/accounts.js','lib/version.js','lib/load.js','lib/match.js','lib/money.js','lib/periods.js','lib/sample.js']

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting()))
})
// A new release clears every older cache.
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k !== cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return
  event.respondWith(caches.match(event.request,{ignoreSearch:true}).then(hit=>hit ?? fetch(event.request)))
})
