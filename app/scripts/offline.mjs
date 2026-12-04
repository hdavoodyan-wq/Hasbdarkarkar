import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const assets = (await readdir("dist/assets")).map((file) => "/assets/" + file);
const revision = createHash("sha256")
  .update(await readFile("dist/index.html"))
  .update(JSON.stringify(assets))
  .digest("hex")
  .slice(0, 16);
await writeFile(
  "dist/sw.js",
  `
const cacheName='hesabyar-preview-'+${JSON.stringify(revision)};
const urls=${JSON.stringify(["/", ...assets])};
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(urls))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys()) if(key.startsWith('hesabyar-preview-') && key!==cacheName) await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 const path=event.request.mode==='navigate'?'/':url.pathname;
 if(urls.includes(path))event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path))||fetch(event.request)));
});
`,
);
