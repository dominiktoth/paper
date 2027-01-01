// Telefonos app: értesítések fogadása, és utolsó ismert állapot, ha nincs net (2027-01-01)
const C='szamlaim-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// mindig a hálózat az első; a mentett másolat csak net nélkül kerül elő. A vezérlő-adatot (control.json) és a belépést nem mentjük.
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.pathname.endsWith('/control.json')||u.pathname.startsWith('/__login'))return;
  const own=u.origin===location.origin,data=u.pathname.includes('/object/public/paper/');if(!own&&!data)return;const key=u.origin+u.pathname;
  e.respondWith(fetch(r).then(x=>{if(x.ok&&x.type!=='opaque'&&!x.redirected){const y=x.clone();e.waitUntil(caches.open(C).then(c=>c.put(key,y)));}return x;}).catch(async z=>{const m=await caches.match(key);if(m)return m;throw z;}));});
self.addEventListener('push',e=>{let d={};try{d=e.data.json();}catch(x){}e.waitUntil(self.registration.showNotification(d.cim||'Számláim',{body:d.szoveg||'',icon:'/icon-192.png',badge:'/icon-badge.png',lang:'hu',tag:d.tag||undefined,renotify:!!d.tag,data:{url:d.url||'/'}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();const to=new URL((e.notification.data||{}).url||'/',location.origin);if(to.origin!==location.origin)return;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{for(const c of L)if(new URL(c.url).origin===to.origin&&'navigate' in c){try{const w=await c.navigate(to.href);return (w||c).focus();}catch(x){}}return self.clients.openWindow(to.href);}));});
