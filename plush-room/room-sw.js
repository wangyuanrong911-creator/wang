// Only cache the public room document. Never cache private query strings, a
// connection error, or a login/challenge page in its place.
const root=new URL(self.registration.scope);
const cacheName='xingye-home-v1-'+root.pathname;
async function remember(response){
 if(!response.ok||response.redirected||response.type!=='basic')return false;
 const copy=response.clone();
 const content=await response.clone().text();
 if(!content.includes('<meta name="plush-room" content="xingye">')||
    !content.includes('id="catalog"')||
    !content.trimEnd().endsWith('</html>'))return false;
 await (await caches.open(cacheName)).put(root.href,copy);
 return true;
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  try{await remember(await fetch(root.href,{cache:'no-store',credentials:'omit'}))}catch{}
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(event.request.mode!=='navigate'||u.origin!==root.origin||
    ![root.pathname,root.pathname+'index.html'].includes(u.pathname))return;
 const cached=caches.open(cacheName).then(c=>c.match(root.href)).catch(()=>null);
 const fresh=fetch(event.request,{cache:'no-store'});
 const stored=fresh.then(r=>remember(r)).catch(()=>false);
 event.waitUntil(stored);
 event.respondWith((async()=>{
  const previous=await cached;
  if(!previous)return fresh;
  let timer;
  try{
   const deadline=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),4500)});
   if(await Promise.race([stored,deadline]))return await fresh;
   return previous;
  }finally{clearTimeout(timer)}
 })());
});
