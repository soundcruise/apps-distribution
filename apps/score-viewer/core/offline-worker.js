const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
const url=path=>new URL(path,self.location.origin).href;
let preparing=null;
// WHATWG JavaScript MIME types, fixed for this candidate (2026-12-04).
const javascriptMimeTypes=new Set([
    'application/ecmascript','application/javascript','application/x-ecmascript','application/x-javascript',
    'text/ecmascript','text/javascript','text/javascript1.0','text/javascript1.1','text/javascript1.2',
    'text/javascript1.3','text/javascript1.4','text/javascript1.5','text/jscript','text/livescript',
    'text/x-ecmascript','text/x-javascript'
]);
function validAssetMime(response,asset){
    if(!/\.(?:js|mjs)$/i.test(asset.path))return true;
    const header=response.headers.get('Content-Type');
    if(header===null)return false;
    // MIME parameters do not change the essence; trim HTTP whitespace only.
    const essence=header.split(';',1)[0].replace(/^[\t\n\r ]+|[\t\n\r ]+$/g,'').toLowerCase();
    return javascriptMimeTypes.has(essence);
}

async function valid(response,asset){return !!response&&response.status===200&&validAssetMime(response,asset)&&await digest(await response.clone().arrayBuffer())===asset.sha256;}
async function status(){const cache=await caches.open(CACHE);let count=0;for(const asset of manifest.assets)if(await valid(await cache.match(url(asset.path)),asset))count++;return {version:manifest.version,ready:count===manifest.assets.length,count,total:manifest.assets.length};}
async function prepare(){
    if(preparing)return preparing;
    preparing=(async()=>{const cache=await caches.open(CACHE);let next=0;
        async function run(){while(next<manifest.assets.length){const asset=manifest.assets[next++],key=url(asset.path);if(await valid(await cache.match(key),asset))continue;
            const response=await fetch(key,{cache:'no-store',credentials:'omit',redirect:'error'});if(!await valid(response,asset))throw Error('asset-verification-failed');await cache.put(key,response);
        }}
        await Promise.all(Array.from({length:4},run));const result=await status();if(!result.ready)throw Error('offline-incomplete');return result;
    })().finally(()=>preparing=null);return preparing;
}
self.addEventListener('install',event=>event.waitUntil(prepare())); // no skipWaiting: a running performance stays on its version
self.addEventListener('activate',event=>event.waitUntil((async()=>{
    const result=await status();if(!result.ready)throw Error('offline-incomplete');
    // Only our own caches. Other apps and their workers are not touched.
    for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==CACHE)await caches.delete(name);
    await self.clients.claim();
})()));
// Read once for validation and reuse those verified bytes for delivery.
async function verifiedResponseBytes(response,asset){
    if(!response||response.status!==200||!validAssetMime(response,asset))return null;
    const bytes=await response.clone().arrayBuffer();
    return await digest(bytes)===asset.sha256?bytes:null;
}
function responseFromVerifiedBytes(response,bytes){
    return new Response(bytes,{status:response.status,statusText:response.statusText,headers:response.headers});
}
// Keep the existing static-cache behavior for special requests and responses.
function canRecreateResponse(request,response,path){
    if(['Range','If-Range','Authorization','X-Sound-Cruise-Pro-Authorization',
        'X-Sound-Cruise-App-Authorization','X-Sound-Cruise-QA-Authorization']
        .some(name=>request.headers.has(name)))return false;
    return response.type==='basic'&&!response.redirected&&response.url===url(path)&&
        !response.headers.has('Content-Range');
}
function deliverVerifiedResponse(request,response,bytes,path){
    return canRecreateResponse(request,response,path)?responseFromVerifiedBytes(response,bytes):response;
}
self.addEventListener('fetch',event=>{
    const request=event.request,u=new URL(request.url);if(request.method!=='GET'||u.origin!==self.location.origin)return;
    const path=u.pathname===ROOT?ROOT+'index.html':u.pathname,asset=entries.get(path);if(!asset)return;
    // Stable versioned app snapshot; unknown URLs and APIs are never cached.
    event.respondWith((async()=>{const cache=await caches.open(CACHE),response=await cache.match(url(path));const bytes=await verifiedResponseBytes(response,asset);if(bytes!==null)return deliverVerifiedResponse(request,response,bytes,path);
        const fresh=await fetch(url(path),{cache:'no-store',credentials:'omit',redirect:'error'});const freshBytes=await verifiedResponseBytes(fresh,asset);if(freshBytes===null)throw Error('asset-verification-failed');await cache.put(url(path),fresh.clone());return deliverVerifiedResponse(request,fresh,freshBytes,path);
    })());
});
self.addEventListener('message',event=>{
    const client=event.source,port=event.ports[0];if(!port||!client?.url||!new URL(client.url).pathname.startsWith(ROOT))return;
    if(!['STATUS','PREPARE'].includes(event.data?.type))return;
    event.waitUntil((event.data.type==='PREPARE'?prepare():status()).then(result=>port.postMessage({ok:true,...result}),()=>port.postMessage({ok:false,error:'offline-preparation-failed'})));
});
