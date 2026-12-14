import {createHash,randomUUID} from 'node:crypto';
import {helperState,helperOrigin} from './helper.mjs';
const sessions=new Map(),busy=new Set();
setInterval(()=>{for(const [k,v] of sessions)if(v.until<Date.now())sessions.delete(k)},60000).unref();
const host='https://stream-cinema.online/kodi';
const id=randomUUID();
function fail(message){throw Object.assign(new Error(message),{name:'KinoError'})}
async function json(request,url,params,label){
 const response=await request(url,{...params,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!response.ok)fail(label+' · HTTP '+response.status);
 const value=await response.json();
 if(!value||value.error)fail(label+' · služba požadavek odmítla.');
 return value;
}
const isPath=p=>typeof p==='string'&&/^\/[A-Za-z0-9_/-]{1,512}$/.test(p)&&!p.includes('//');
export async function register(input,user,request=fetch){
 const sid=input?.session_id;
 if(input?.restore!==true||input?.consent!==true||typeof sid!=='string'||!sid||sid.length>512||!user)throw Error();
 const key=createHash('sha256').update(JSON.stringify([user,sid])).digest('hex');
 if(busy.has(key))return {message:'Požadavek již běží.'};
 busy.add(key);
 try{
 const headers={'User-Agent':'KinoDoma/1.6.1','X-Uuid':id,Accept:'application/json'};
 const query=new URLSearchParams({DV:1,HDR:1,lang:'cs',old:1,pro:'kraska',skin:'KinoDoma',uid:id,ver:'2.0'});
 for(const [k,v] of sessions)if(v.until<Date.now())sessions.delete(k);

 const files=await json(request,'https://api.kra.sk/api/file/list',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session_id:sid,data:{parent:null,filter:'sc.json'}})},'Kontrola registrace');
 const list=Array.isArray(files.data)?files.data:files.data?.files;
 if(!Array.isArray(list)||files.error_code||list.some(f=>typeof f?.name!=='string'))fail('Kontrolu registrace nelze dokončit.');
 const matches=list.filter(f=>f.name==='sc.json');
 if(matches.length!==1||!/^[-_a-zA-Z0-9]{1,256}$/.test(matches[0].ident||''))fail('Chybí jednoznačná záloha sc.json. Registrace se nezměnila.');
 const file=await json(request,'https://api.kra.sk/api/file/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({session_id:sid,data:{ident:matches[0].ident}})},'Otevření zálohy');
 const url=new URL(file.data.link);
 if(url.protocol!=='https:'||!url.hostname.endsWith('.kra.sk')||url.username||url.password||url.port||url.href.includes(sid))fail('Nelze ověřit adresu zálohy.');
 const backup=await request(url.href,{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!backup.ok||Number(backup.headers.get('content-length'))>128){await backup.body?.cancel();fail('Zálohu nelze načíst.')}
 let data=Buffer.alloc(0);
 for await(const part of backup.body){
  if(data.length+part.length>128)fail('Neplatná velikost zálohy.');
  data=Buffer.concat([data,part]);
 }
 const token=data.toString('utf8').trim();
 data.fill(0);
 if(!/^[-_a-zA-Z0-9]{32}$/.test(token))fail('Neplatný formát zálohy. Soubor zůstal beze změny.');
 const auth={until:Date.now()+3600000};sessions.set(key,auth);
 const get=path=>{
 if(!isPath(path))fail('Neplatná cesta katalogu.');
 return json(request,host+path+'?'+query,{headers:{...headers,'X-AUTH-TOKEN':token}},'Katalog Stream Cinema');
 };
 let film;
 for(const path of ['/FMovies/latest','/FMovies/popular']){
  const catalog=await get(path);
  film=catalog.menu?.find(m=>String(m.id)==='71724'&&m.unique_ids?.imdb==='tt39390497');
  if(film)break;
 }
 if(!film?.url?.startsWith('/Play/'))fail('Facing El Chapo není v novinkách ani mezi populárními filmy.');
 const movie=await get(film.url);
 const stream=movie.strms?.find(s=>s.provider==='kraska'&&s.quality==='4K'&&s.lang==='CZ');
 if(!stream)fail('Varianta 4K CZ není dostupná.');
 if(helperState!=='ready'||!helperOrigin)fail('SC Helper není připraven.');
 const info=await get(stream.url);
 const version='v'+info.version,value=info[version];
 if(!/^v\d+$/.test(version)||typeof value!=='string'||!value||value.length>4096)fail('Chybí údaje pro přehrání.');
 const local=await json(request,helperOrigin+'/play?'+new URLSearchParams({ident:version+':'+value,token:sid}),{},'SC Helper');
 const source=new URL(local.url);
 if(source.origin!==helperOrigin||source.username||source.password||!/^\/stream\/[a-zA-Z0-9_-]+$/.test(source.pathname)||source.search||source.hash)throw Error();
 if(sessions.get(key)!==auth)throw Error();
 auth.source=source.href;auth.ticket=randomUUID();auth.user=user;
 return {message:'Zdroj 4K CZ připraven.',ticket:auth.ticket};
 }catch(e){
 const prefix=sessions.has(key)?'Záloha načtena. ':'';
 return {message:prefix+(e.name==='KinoError'?e.message:'Požadavek se nezdařil. Zkontroluj spojení a stav služeb.')};
 }finally{busy.delete(key)}
}
export function lookup(ticket,user){
 for(const a of sessions.values())if(a.user===user&&a.ticket===ticket&&a.until>Date.now()&&a.source?.startsWith(helperOrigin+'/stream/'))return a.source;
}
export function forget(sid,user){
 sessions.delete(createHash('sha256').update(JSON.stringify([user,sid])).digest('hex'));
}
