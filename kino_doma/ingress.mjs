import {catalog,lookup,forget} from './sc.mjs';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import http from 'node:http';
import fs from 'node:fs';
const ui=fs.readFileSync('account.html');
const text=x=>typeof x==='string'&&x.length<=512&&x.length>0;
export async function kra(path,input,request=fetch){
 const {session_id,data}=input;
 if(!text(session_id))throw Error();
 let args;
 if(path==='user/info')args={};
 else if(path==='file/list'&& (data.parent===null||text(data.parent)||Number.isSafeInteger(data.parent)))args={parent:data.parent,filter:null};
 else if(path==='file/download'&&text(data.ident)&&/^[A-Za-z0-9_-]+$/.test(data.ident))args={ident:data.ident};
 else throw Error();
 const response=await request('https://api.kra.sk/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session_id,data:args}),redirect:'error',signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error();
 const info=(await response.json()).data;
 if(path==='user/info'&&info&&typeof info==='object')return {data:{days_left:info.days_left??null}};
 if(path==='file/list'){
  const files=Array.isArray(info)?info:info?.files;
  if(!Array.isArray(files))throw Error();
  return {data:files.filter(f=>String(f?.name||f?.filename).toLowerCase()!=='sc.json').map(f=>Object.fromEntries(['name','filename','type','kind','mime','mime_type','is_directory','is_dir','is_folder','folder','ident','id'].filter(k=>['string','number','boolean'].includes(typeof f?.[k])).map(k=>[k,f[k]])))};
 }
 if(path==='file/download'){
  const url=new URL(info.link);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.kra.sk')||url.username||url.password||url.port||url.href.includes(session_id))throw Error();
  return {data:{link:url.href}}
 }
 throw Error()
}
export function ingress(q,r){
 const send=(code,type,data)=>{r.writeHead(code,{'Content-Type':type,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});r.end(data)};
 const reject=()=>send(403,'text/plain','Access denied');
 if(q.socket.remoteAddress!=='172.30.32.2'||!q.headers['x-remote-user-id'])return reject();
 const user=q.headers['x-remote-user-id'];
 if(q.method==='GET'&&/^\/watch\/[a-f0-9-]{36}$/.test(q.url)){
  const src=lookup(q.url.slice(7),user);if(!src)return reject();
  const range=q.headers.range;if(range&&!/^bytes=\d+-\d*$/.test(range))return reject();
  const controller=new AbortController();r.on('close',()=>controller.abort());
  (async()=>{
   const up=await fetch(src,{redirect:'error',headers:{'Accept-Encoding':'identity',...(range?{Range:range}:{})},signal:controller.signal});
   if(up.status===416){controller.abort();return send(416,'text/plain','Range unavailable')}
   if(![200,206].includes(up.status)||!up.body){controller.abort();return send(502,'text/plain','Video unavailable')}
   for(const h of ['content-length','content-range','accept-ranges'])if(up.headers.has(h))r.setHeader(h,up.headers.get(h));
   const type=up.headers.get('content-type')?.split(';')[0];
   r.writeHead(up.status,{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':['video/mp4','video/webm','video/x-matroska'].includes(type)?type:'application/octet-stream'});
   await pipeline(Readable.fromWeb(up.body),r)
  })().catch(()=>{if(!r.headersSent)send(502,'text/plain','Video unavailable');else r.destroy()});return
 }
 if(q.method==='GET'&&q.url.split('?')[0]==='/'){
  r.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' https://api.kra.sk; media-src 'self' https://*.kra.sk; base-uri 'none'; form-action 'none'; frame-ancestors 'self'");
  return send(200,'text/html; charset=utf-8',ui)
 }
 if(q.method!=='POST'||!q.headers.origin?.startsWith('https://')||q.headers['x-kino']!=='1'||q.headers['content-type']!=='application/json'||!q.url.startsWith('/kra/'))return reject();
 let msg='';q.setEncoding('utf8');
 q.on('data',s=>{msg+=s;if(msg.length>4096)q.destroy()});
 q.on('end',async()=>{try{const input=JSON.parse(msg);
 const route=/^\/kra\/sc\/(news|next|variants|play)$/.exec(q.url);
 const out=route?await catalog(route[1],input,user):q.url==='/kra/sc/end'?(forget(input.session_id,user),{}):await kra(q.url.slice(5),input);
 send(200,'application/json',JSON.stringify(out))}catch{send(502,'application/json','{"error":true}')}});
}
export function startIngress(){
 http.createServer(ingress).on('error',()=>console.error('Ingress unavailable')).listen(8099,'0.0.0.0');
}
