const CACHE='sounders-v35-20261227';const CORE=['./assets/map/maplibre-gl.js','./assets/map/maplibre-gl.css','./assets/map/leaflet-maplibre-gl.js','./assets/sounders.png','./assets/map/leaflet.css','./assets/map/MarkerCluster.css','./assets/map/leaflet.js','./assets/map/leaflet.markercluster.js','./assets/map/nordic.js','./tour.js?v=9','./','./index.html','./history.txt','./style.css?v=26','./data.js?v=6','./app.js?v=26','./manifest.webmanifest?v=7','./assets/logo-192.png','./assets/logo-512.png','./assets/andre.png','./assets/christer.png','./assets/Lasse.png','./assets/Henke.png','./assets/archive.jpg','./assets/logo.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sounders-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;if(r.mode==='navigate'){event.respondWith(fetch(r).catch(()=>caches.match('./index.html')));return}event.respondWith(caches.match(r).then(v=>v||fetch(r)))});
 self.addEventListener('push',event=>{
  let data={title:'Sounders',body:'Ny information från Sounders',url:'/'};
  try{if(event.data)data={...data,...event.data.json()}}catch{}
  event.waitUntil(self.registration.showNotification(data.title,{
    body:data.body,
    icon:'./assets/logo-192.png',
    badge:'./assets/logo-192.png',
    tag:'sounders-app-notis',
    data:{url:data.url||'/'},
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const url=new URL(event.notification.data?.url||'/',self.location.origin).href;
  event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const client of list){if('focus' in client){client.navigate(url);return client.focus()}}
    if(clients.openWindow)return clients.openWindow(url);
  }));
});
