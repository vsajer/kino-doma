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
  return {data:files.map(f=>Object.fromEntries(['name','filename','type','kind','mime','mime_type','is_directory','is_dir','is_folder','folder','ident','id'].filter(k=>['string','number','boolean'].includes(typeof f?.[k])).map(k=>[k,f[k]])))};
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
 if(q.method==='GET'&&q.url.split('?')[0]==='/'){
  r.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' https://api.kra.sk; media-src https://*.kra.sk; base-uri 'none'; form-action 'none'; frame-ancestors 'self'");
  return send(200,'text/html; charset=utf-8',ui)
 }
 if(q.method!=='POST'||!q.headers.origin?.startsWith('https://')||q.headers['x-kino']!=='1'||q.headers['content-type']!=='application/json'||!q.url.startsWith('/kra/'))return reject();
 let msg='';q.setEncoding('utf8');
 q.on('data',s=>{msg+=s;if(msg.length>4096)q.destroy()});
 q.on('end',async()=>{try{const out=await kra(q.url.slice(5),JSON.parse(msg));send(200,'application/json',JSON.stringify(out))}catch{send(502,'application/json','{"error":true}')}});
}
export function startIngress(){
 http.createServer(ingress).on('error',()=>console.error('Ingress unavailable')).listen(8099,'0.0.0.0');
}
