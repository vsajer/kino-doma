import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// No network calls, Kodi profile or real account data are needed.
const src=readFileSync(new URL('../kino_doma/sc.mjs',import.meta.url),'utf8');
const fake=src.replace("import {installationId} from './installation.mjs';","const installationId=randomUUID;").replace("import {helperState,helperOrigin} from './helper.mjs';","const helperState='ready',helperOrigin='http://127.0.0.1:12345';");
assert.notEqual(fake,src);
const {catalog,lookup,forget}=await import('data:text/javascript;base64,'+Buffer.from(fake).toString('base64'));
const input={session_id:'only-for-tests',consent:true,restore:true,feed:'latest'};
const film={type:'video',url:'/Play/testfilm',info:{year:2026},i18n_info:{cs:{otitle:'Město řek'},en:{title:'City of Rivers - [B]EN[/B] (2026)'}}};
const next={type:'next',url:'/FMovies/latest?page=2&pg=2&other=ignored'};
const streams=[{quality:'4K',provider:'kraska',lang:'CZ',url:'/A',vinfo:'HEVC',size:'14 GB'},{quality:'1080p',provider:'kraska',url:'/B',lang:'SK',vinfo:'H264',size:'5 GB'}];
function setup(user,fail=''){
 const seen=[];
 const mock=async(u,p)=>{
  const url=new URL(u);
  assert.equal(p.redirect,'error');
  seen.push(url.pathname);
  if(url.pathname===fail)return new Response('ignored',{status:503});
  if(user==='prefs'&&['/kodi/Play/testfilm','/kodi/A'].includes(url.pathname)){
   assert.equal(url.searchParams.get('HDR'),'2');assert.equal(url.searchParams.get('dub'),'1');assert.equal(url.searchParams.get('pro'),'kraska');
  }
  switch(url.pathname){
   case '/kodi/auth/token/update':assert.equal(p.method,'POST');assert.equal(url.searchParams.get('krt'),input.session_id);assert.equal(url.searchParams.get('token'),'a'.repeat(32));return Response.json({ok:true});
   case '/api/file/list':return Response.json({data:[{name:'sc.json',ident:'sample'}]});
   case '/api/file/download':return Response.json({data:{link:'https://demo.kra.sk/mock'}});
   case '/mock':return new Response('a'.repeat(32));
   case '/kodi/FMovies/latestd':return Response.json({menu:[film]});
   case '/kodi/FMovies/latest':
    assert.equal(url.searchParams.has('other'),false);
    if(url.searchParams.get('page')==='2')return Response.json({menu:[{...film,url:'/Play/second'}]});
    return Response.json({menu:[film,{...film,url:'https://example.org'},next]});
   case '/kodi/Play/testfilm':return Response.json({strms:[...streams,{provider:'other',url:'/wrong'}]});
   case '/kodi/A':case '/kodi/B':return Response.json({version:1,v1:'placeholder'});
   case '/play':return Response.json({url:'http://127.0.0.1:12345/stream/mock'});
   default:throw Error('Unknown fixture');
  }
 };
 return {seen,go:(action,params={})=>catalog(action,{...input,...params},user,mock)};
}
test('Filmy, další strana, dvě verze, volba druhé a konec relace',async()=>{
 const {seen,go}=setup('one');
 await assert.rejects(go('news',{consent:false}));
 const page=await go('news');
 assert.equal(page.items.length,1);assert.equal(page.items[0].title,'Město řek');
 assert.equal(page.items[0].original,'City of Rivers');
 const page2=await go('next',{key:page.next});
 assert.equal(page2.next,null);assert.equal(page2.items.length,1);
 const versions=await go('variants',{key:page.items[0].key});
 assert.equal(versions.items.length,2);
 assert.deepEqual(versions.items.map(s=>s.quality),['4K','1080p']);
 assert.equal(seen.includes('/play'),false);
 const watch=await go('play',{key:versions.items[1].key});
 assert.deepEqual(seen.slice(-2),['/kodi/B','/play']);
 assert(lookup(watch.ticket,'one'));assert(!lookup(watch.ticket,'two'));
 const clock=Date.now;
 try{const t=clock();Date.now=()=>t+95*60000;assert(lookup(watch.ticket,'one'))}finally{Date.now=clock}
 assert.doesNotMatch(JSON.stringify({page,page2,versions,watch}),/testfilm|only-for-tests|\/stream\/|127\.0\.0\.1|a{32}/);
 forget(input.session_id,'one');assert(!lookup(watch.ticket,'one'));
});
test('Nabídka dabovaných filmů a oddělení účtů',async()=>{
 const {go,seen}=setup('dub');
 const page=await go('news',{feed:'latestd'});
 assert.equal(seen.at(-1),'/kodi/FMovies/latestd');
 const other=setup('foreign');
 assert.match((await other.go('variants',{key:page.items[0].key})).message,/neplatí/);
 assert.equal(other.seen.length,0);
 assert.match((await go('variants',{key:'/Play/testfilm'})).message,/neplatí/);
 assert.match((await go('play',{key:page.items[0].key})).message,/neplatí/);
});
for(const [path,phase] of [['/kodi/FMovies/latest','Novinky'],['/kodi/Play/testfilm','Verze filmu'],['/kodi/B','Vybraná verze'],['/play','SC Helper']]){
 test('Chyba 503 · '+phase,async()=>{
  const {go,seen}=setup(phase,path);
  let result=await go('news');
  if(result.items)result=await go('variants',{key:result.items[0].key});
  if(result.items)result=await go('play',{key:result.items[1].key});
  assert.equal(result.message,phase+' · HTTP 503. text.');assert.equal(seen.at(-1),path);
 });
}
test('Diagnostika nezobrazuje soukromá data odpovědi',async()=>{
 const out=await catalog('news',input,'diag',async()=>Response.json({error_name:'origin_bad_gateway',detail:'private-example',retry_after:60},{status:503,headers:{'cf-ray':'internal-example'}}));
 assert.match(out.message,/JSON.*Cloudflare.*60 s/);
 assert.doesNotMatch(out.message,/example/);
});

test('Filtry a jedna aktualizace na relaci při přehrání',async()=>{
 const {seen,go}=setup('prefs');
 const page=await go('news',{filters:{HDR:2,dub:1,pro:'invalid'}});
 const versions=await go('variants',{key:page.items[0].key});
 for(let i=0;i<2;i++)assert((await go('play',{key:versions.items[0].key,updateRegistration:true})).ticket);
 assert.equal(seen.filter(x=>x==='/kodi/auth/token/update').length,1);
});

test('Export pro Kodi obsahuje jen katalogovou cestu filmu',async()=>{
 const {go}=setup('export');
 const page=await go('news');
 const result=await go('variants',{key:page.items[0].key});
 assert.equal(result.kodi,'plugin://plugin.video.stream-cinema/?url='+Buffer.from('/Play/testfilm').toString('hex'));
});

test('HTML 503 poskytne jen bezpečnou kategorii a referenci',async()=>{
 const out=await catalog('news',input,'html',async()=>new Response('<h1>Service Unavailable</h1> private-example',{status:503,headers:{'content-type':'text/html','cf-ray':'1234567890abcdef-PRG'}}))
 assert.match(out.message,/služba nedostupná.*PRG/)
 assert.doesNotMatch(out.message,/private-example/)
})
test('Registrace před verzemi, po výběru už bez změny',async()=>{
 const {seen,go}=setup('order')
 const page=await go('news')
 const v=await go('variants',{key:page.items[0].key,updateRegistration:true})
 assert.deepEqual(seen.slice(-2),['/kodi/auth/token/update','/kodi/Play/testfilm'])
 await go('play',{key:v.items[0].key,updateRegistration:true})
 assert.equal(seen.filter(x=>x.endsWith('/update')).length,1)
})
