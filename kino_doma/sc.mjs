import {execFile} from 'node:child_process';
async function pythonCatalog(path,filters,token,play,label){
 const result=await new Promise(resolve=>{
  if(process.getuid?.()!==1000)return resolve({failed:"PermissionError"});
  const child=execFile('python3',['-I','-B','/app/sc_client.py'],{
   timeout:24000,maxBuffer:6000000,killSignal:'SIGKILL',
   env:{PATH:'/usr/local/bin:/usr/bin:/bin',HOME:'/tmp'}
  },(err,out)=>{
   if(err)return resolve({});
   try{resolve(JSON.parse(out))}catch{resolve({})}
  });
  if(!child.stdin)return resolve({failed:'PermissionError'});
  child.stdin.on('error',()=>{});
  child.stdin.end(JSON.stringify({uid:id,path,filters,token,play}));
 });
 const prefix=label+' · SC kodiutils.py + system.py + requests · ';
 if(result.http){
  const [status,ray,kind]=result.http;
  fail(prefix+'HTTP '+status+' · '+kind+(ray?' · Ray '+ray:''));
 }
 if(!result.data){
  const errors={SSLError:'TLS',ConnectTimeout:'čas spojení',ReadTimeout:'čas odpovědi',ConnectionError:'spojení selhalo',PermissionError:'oprávnění procesu',TimeoutError:'časový limit',SSLCertVerificationError:'ověření certifikátu',JSONDecodeError:'neplatný JSON',ValueError:'neplatná odpověď',gaierror:'DNS',FileNotFoundError:'chybí archiv'};
  fail(prefix+(errors[result.failed]||'modul nedokončil požadavek'));
 }
 return result.data;
}

import {createHash,randomUUID} from 'node:crypto';
import {helperState,helperOrigin} from './helper.mjs';

const sessions=new Map();
const host='https://stream-cinema.online/kodi';
import {installationId} from './installation.mjs';
const id=installationId();
const feeds={latest:'Novinky',latestd:'Novinky dabované'};
const keyOf=(user,sid)=>createHash('sha256').update(JSON.stringify([user,sid])).digest('hex');
const isPath=p=>typeof p==='string'&&/^\/[A-Za-z0-9_/-]{1,512}$/.test(p)&&!p.includes('//');
const clean=(value,n=145)=>typeof value==='string'?value.replace(/\[(?:\/?(?:B|I|COLOR|LIGHT|UPPERCASE|LOWERCASE|CR)(?:\s+[^\]]+)?)\]/gi,'').replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const ttl=45*60*1000;
const watchTTL=4*60*60*1000;
function purge(){
 for(const [key,s] of sessions){
  if(s.busy)continue;
  if(s.until<=Date.now()){s.films.clear();s.variants.clear();s.next=null}
  if(s.watch?.until<=Date.now())s.watch=null;
  if(!s.watch&&s.until<=Date.now())sessions.delete(key);
 }
}
setInterval(purge,60000).unref();
function fail(message){throw Object.assign(new Error(message),{name:'KinoError'})}
// Expose only fixed categories. Never forward response contents or request URLs.
async function describeFailure(response){
 const mime=response.headers.get('content-type')||'';
 const cf=response.headers.has('cf-ray');
 const reader=response.body?.getReader();
 let raw='';
 if(reader){
  try{
   const decoder=new TextDecoder();
   while(raw.length<8192){
    const {value,done}=await reader.read();
    if(done)break;
    raw+=decoder.decode(value.subarray(0,8192-raw.length),{stream:true});
   }
  }catch{}finally{await reader.cancel().catch(()=>{})}
 }
 let obj;
 try{obj=JSON.parse(raw)}catch{}
 const kind=obj?'JSON':/html/i.test(mime)?'HTML':raw.length?'text':'bez obsahu';
 const hints=[];
 if(cf)hints.push('přes Cloudflare');
 if(obj?.error_name==='origin_bad_gateway'||obj?.error_name==='origin_unavailable')hints.push('chyba zdrojového serveru');
 else if(obj?.system?.msgERROR||obj?.error)hints.push('chyba služby');
 else if(response.headers.get('cf-mitigated')==='challenge')hints.push('vyžadováno ověření klienta');
 else if(/cloudflare-nginx|cloudflare ray id/i.test(raw))hints.push('chybová stránka Cloudflare');
 else if(kind==='HTML'){
  const plain=raw.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  const known=[
   [/too many requests|rate limit/i,'limit požadavků'],
   [/maintenance|údržb/i,'údržba'],
   [/invalid token|expired token|token expired|unauthorized/i,'chyba autorizace'],
   [/access denied|forbidden/i,'odepřený přístup'],
   [/gateway timeout|upstream timed out/i,'časový limit serveru'],
   [/no server is available|no healthy upstream/i,'nedostupný server v pozadí'],
   [/service (temporarily )?unavailable/i,'služba nedostupná']
  ];
  hints.push(known.find(([re])=>re.test(plain))?.[1]||'bez rozpoznané příčiny');
  if(/nginx/i.test(plain))hints.push('nginx');
  if(/apache\//i.test(plain))hints.push('Apache');
 }
 if(kind==='HTML'){
  const date=Date.parse(response.headers.get('date'));
  if(Number.isFinite(date))hints.push(new Date(date).toISOString().slice(0,19)+' UTC');
  const ray=response.headers.get('cf-ray');
  if(/^[a-f0-9]{16,24}-[A-Z]{3}$/.test(ray||''))hints.push('Ray '+ray);
 }
 const retry=response.headers.get('retry-after')??obj?.retry_after;
 const later=/^[0-9]{1,5}$/.test(String(retry))?' Zkus znovu za '+Number(retry)+' s.':'';
 return ' '+[kind,...hints].join(' · ')+'.'+later;
}
async function json(request,url,params,label,timeout=20000){
 let response;
 try{response=await request(url,{...params,redirect:'error',signal:AbortSignal.timeout(timeout)})}
 catch(e){fail(label+' · '+(e.name==='TimeoutError'?'vypršel časový limit.':'spojení selhalo.'))}
 if(!response.ok){
  const diagnostic=await describeFailure(response);
  fail(label+' · HTTP '+response.status+'.'+diagnostic);
 }
 const value=await response.json().catch(()=>null);
 if(!value||typeof value!=='object')fail(label+' · neplatná odpověď.');
 if(value.error||value.system?.msgERROR)fail(label+' · služba oznámila chybu.');
 return value;
}

function streamFilters(input){
 const out={};
 for(const [k,v] of Object.entries(input??{})){
  const rule=['HDR','DV'].includes(k)?/^[012]$/:['dub','tit','ste','hevc','atmos'].includes(k)?/^[01]$/:['b','f'].includes(k)?/^[0-9]{1,14}([,-][0-9]{1,14})?$/:k==='la'?/^[a-zA-Z]{2,3}$/:k==='q'?/^[0-9]{1,4}$/:null;
  if(rule&&['number','string'].includes(typeof v)&&rule.test(String(v)))out[k]=String(v);
 }
 return out;
} // Never keep
// credentials in movie selections or return service paths to the browser.
async function openCatalog(sid,request,session,update=false){
 const headers={'User-Agent':'KinoDoma/1.8.4','X-Uuid':id,Accept:'application/json'};
 const query=new URLSearchParams({DV:0,HDR:1,lang:'en',old:1,pro:'kraska',skin:'KinoDoma',uid:id,ver:'2.0'});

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
 if(update){
  const fingerprint=createHash('sha256').update(token).digest('hex');
  if(session.updated!==fingerprint){
   const args=new URLSearchParams(query);
   args.set('krt',sid);args.set('token',token);args.sort();
   const result=await json(request,host+'/auth/token/update?'+args,{method:'POST',headers},'Aktualizace registrace');
   if(result.success===false||result.ok===false||result.error_code>0)fail('Aktualizace registrace nebyla potvrzena.');
   session.updated=fingerprint;
  }
 }
 return async (path,label,params=null,filters={},operation=null)=>{
  if(!isPath(path))fail(label+' · neplatná položka.');
  if(operation && request===fetch)return pythonCatalog(path,filters,token,operation==='play',label);
  const q=new URLSearchParams(query);
  if(params)for(const [k,v] of params)if(!query.has(k))q.append(k,v);
  for(const [k,v] of Object.entries(filters))q.set(k,v);
  q.sort();
  return json(request,host+path+'?'+q,{headers:{...headers,'X-AUTH-TOKEN':token}},label);
 };
}
function nextPage(row,feed){
 if(typeof row?.url!=='string'||row.url.length>2048)return null;
 const [path,query]=row.url.split('?');
 if(path!=='/FMovies/'+feed||!query)return null;
 const params=new URLSearchParams(query);
 const out=new URLSearchParams();
 for(const [k,v] of params){
  if(/^(pg|view|limit|page|typ|y|of|od|dub|mu\[\d*\])$/.test(k)&&/^[A-Za-z0-9_.,-]{0,80}$/.test(v))out.append(k,v);
 }
 if(!out.has('page')&&!out.has('pg'))return null;
 return out;
}
function asFilm(row,films){
 if(row?.type!=='video'||!isPath(row.url)||!row.url.startsWith('/Play/'))return null;
 const loc=row.i18n_info||{};
 const names=[loc.cs,loc.sk,loc.en,row.info,row].flatMap(x=>{
  if(!x)return [];
  return [x.otitle,x.title?.split?.(' - [B]')[0],x.originaltitle].map(t=>clean(t)).filter(Boolean);
 });
 const title=names[0];
 if(!title)return null;
 const aliases=[...new Set(names)].slice(0,7);
 const original=clean(loc.en?.otitle)||clean(loc.en?.title?.split?.(' - [B]')[0]);
 const year=/^\d{4}$/.test(row.info?.year)?String(row.info.year):'';
 const key=randomUUID();
 films.set(key,{path:row.url,id:/^[0-9]{1,20}$/.test(String(row.id))?String(row.id):''});
 return {key,title,aliases,original:original!==title?original:'',year};
}
function asStream(s,variants){
 if(s?.provider!=='kraska'||!isPath(s.url))return null;
 const key=randomUUID();
 variants.set(key,s.url);
 return {key,quality:clean(s.quality,30)||'Verze bez označení',lang:clean(s.lang,50),
  video:clean(s.vinfo,90),audio:clean(s.ainfo,180).replace(/^\s*,\s*/,''),size:clean(s.size,30),
  rate:Number(s.bitrate)>0&&Number(s.bitrate)<1e10?(Number(s.bitrate)/1e6).toFixed(1).replace('.',',')+' Mb/s':''};
}
const expired='Výběr už neplatí. Otevři Novinky znovu.';
export async function catalog(action,input,user,request=fetch){
 const sid=input?.session_id;
 if(input?.consent!==true||input?.restore!==true||typeof sid!=='string'||!sid||sid.length>512||!user)throw Error();
 const key=keyOf(user,sid);
 purge();
 let s=sessions.get(key);
 if(s?.busy)return {message:'Počkej na dokončení předchozího požadavku.'};
 if(!s){
  if(action!=='news')return {message:expired};
  if(sessions.size>=64)return {message:'Příliš mnoho otevřených relací.'};
  s={films:new Map(),variants:new Map(),until:Date.now()+ttl};
  sessions.set(key,s);
 }
 s.busy=true;
 let phase='Obnova registrace';
 try{
  if(action==='news'||action==='next'){
   const next=action==='next';
   const feed=next?s.feed:input.feed;
   if(!Object.hasOwn(feeds,feed)||typeof feed!=='string'||(next&&(!s.next||s.nextKey!==input.key)))fail(expired);
   const get=await openCatalog(sid,request,s);
   phase=feeds[feed];
   const data=await get('/FMovies/'+feed,phase,next?s.next:null);
   if(!Array.isArray(data.menu))fail(phase+' · chybí seznam filmů.');
   const films=next?new Map(s.films):new Map();
   const items=data.menu.slice(0,500).map(row=>asFilm(row,films)).filter(Boolean);
   if(!items.length)fail(phase+' · žádné přehratelné filmové položky.');
   const continuation=films.size>=1000?null:nextPage(data.menu.find(x=>x?.type==='next'),feed);
   if(sessions.get(key)!==s)fail(expired);
   if(!next)s.filters=streamFilters(input.filters);
   s.films=films;s.variants.clear();s.feed=feed;s.next=continuation;
   s.nextKey=continuation?randomUUID():null;
   s.until=Date.now()+ttl;
   return {items,next:s.nextKey};
  }
  if(action==='variants'){
   const {path,id:movieId}=s.films.get(input.key)??{};
   if(!path)fail(expired);
   const get=await openCatalog(sid,request,s,input.updateRegistration===true);
   phase='Verze filmu';
   const movie=await get(path,phase,null,s.filters,"variants");
   const variants=new Map();
   if(!Array.isArray(movie.strms))fail(phase+' · služba nevrátila seznam verzí.');
   const items=movie.strms.slice(0,150).map(row=>asStream(row,variants)).filter(Boolean);
   if(sessions.get(key)!==s)fail(expired);
   s.variants=variants;s.until=Date.now()+ttl;
   const kodi='plugin://plugin.video.stream-cinema/?'+(movieId?'id='+Buffer.from(movieId).toString('hex')+'&':'')+'url='+Buffer.from(path).toString('hex');
   return {items,kodi,message:items.length?'':'Film nemá dostupnou verzi na KRA.sk.'};
  }
  if(action!=='play')fail('Neznámá volba.');
  const path=s.variants.get(input.key);
  if(!path)fail(expired);
  if(helperState!=='ready'||!helperOrigin)fail('SC Helper není připraven. Zkontroluj jeho stav.');
  const get=await openCatalog(sid,request,s,input.updateRegistration===true);
  phase='Vybraná verze';
  const info=await get(path,phase,null,s.filters,"play");
  if(sessions.get(key)!==s)fail(expired);
  phase='SC Helper';
 const version='v'+info.version,value=info[version];
 if(!/^v\d+$/.test(version)||typeof value!=='string'||!value||value.length>4096)fail('Chybí údaje pro přehrání.');
 const local=await json(request,helperOrigin+'/play?'+new URLSearchParams({ident:version+':'+value,token:sid}),{},'SC Helper',35000);
 const source=new URL(local.url);
 if(source.origin!==helperOrigin||source.username||source.password||!/^\/stream\/[a-zA-Z0-9_-]+$/.test(source.pathname)||source.search||source.hash)throw Error();
  if(sessions.get(key)!==s)fail(expired);
  const ticket=randomUUID();
  s.watch={source:source.href,ticket,user,until:Date.now()+watchTTL};
  s.until=Date.now()+ttl;
  return {ticket};
 }catch(e){
  return {message:e.name==='KinoError'?e.message:phase+' · požadavek se nezdařil.'};
 }finally{s.busy=false}
}
export function lookup(ticket,user){
 for(const {watch} of sessions.values()){
  if(watch&&watch.user===user&&watch.ticket===ticket&&watch.until>Date.now()&&watch.source.startsWith(helperOrigin+'/stream/'))return watch.source;
 }
}
export function forget(sid,user){sessions.delete(keyOf(user,sid))}
