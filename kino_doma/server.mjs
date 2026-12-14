import {startHelper,helperState} from './helper.mjs';
import {startIngress} from './ingress.mjs';
import http from 'node:http';
import fs from 'node:fs';
const clip=Buffer.from(fs.readFileSync('test.b64','ascii'),'base64'),data=JSON.parse(fs.readFileSync('catalog.json','utf8').trim());
const page=fs.readFileSync('index.html');
const version='1.6.0';
const playlist=fs.readFileSync('test.m3u8');
const segments=JSON.parse(fs.readFileSync('hls.json','utf8'));
const configPath=process.env.OPTIONS_PATH||'/data/options.json';
let config={},configError=false;
try{
 const parsed=JSON.parse(fs.readFileSync(configPath,'utf8'));
 if(!parsed || typeof parsed!=='object' || Array.isArray(parsed))throw new Error();
 config=parsed;
}catch(e){
 configError=true;
 console.warn('Kino doma: settings unavailable ('+(e.code||'invalid JSON')+'); sharing disabled');
}
if(process.getuid?.()===0){
 process.setgroups([]);
 if(config.sc_helper===true)startHelper();
 process.setgid(1000);
 process.setuid(1000);
 if(process.getuid()!==1000 || process.getgid()!==1000)throw Error('Privilege drop failed');
}
console.log('Kino doma',version,'uid',process.getuid?.(),'config',configError?'unavailable':'ok');
function sharedLink(){
 if(config.share_kra_lan!==true||!config.kra_url)return null;
 try{
  const u=new URL(config.kra_url);
  if(u.protocol!=='https:'||u.port||u.username||u.password||!u.hostname.endsWith('.kra.sk')||u.hostname==='api.kra.sk'||u.hash)return null;
  return u.href
 }catch{return null}
}
const link=sharedLink();
const state=configError?'config_error':link?'ready':config.share_kra_lan?'invalid':'off';
startIngress();
http.createServer((q,r)=>{
 const host=q.headers.host||'';
 if(!/^[a-zA-Z0-9.-]+(:[0-9]+)?$/.test(host)){r.writeHead(400);return r.end()}
 r.setHeader('Cache-Control','no-store');r.setHeader('Referrer-Policy','no-referrer');
 const path=q.url.split('?')[0],url='http://'+host;
 const send=(code,type,b)=>{r.writeHead(code,{'Content-Type':type,'Content-Length':Buffer.byteLength(b),'X-Content-Type-Options':'nosniff'});r.end(q.method==='HEAD'?undefined:b)};
 const json=o=>send(200,'application/json',JSON.stringify(o));
 if(path.startsWith('/msx/')||path.startsWith('/test.')||path.endsWith('.ts'))r.setHeader('Access-Control-Allow-Origin','*');
 r.setHeader('Access-Control-Allow-Headers','Range, Content-Type');
 if(q.method==='OPTIONS'){r.writeHead(204);return r.end()}
 if(!['GET','HEAD'].includes(q.method))return send(405,'text/plain','');
 if(path==='/'){
 r.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' https://api.kra.sk; media-src 'self' https://*.kra.sk; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
 return send(200,'text/html; charset=utf-8',page);
}
 if(path==='/catalog.json')return json(data);

 if(path==='/status.json')return json({version,kra:state,helper:helperState});
 if(path==='/msx/start.json')return json({name:'Kino doma',version,parameter:'content:'+url+'/msx/test.json'});
 if(path==='/msx/test.json'){
  const tile=(label,layout,src)=>({type:'default',layout,label,icon:'play-circle-outline',action:'video:'+url+src});
  const items=[tile('Test MP4 · 12 s','0,0,6,2','/test.mp4'),tile('Test HLS · 12 s','6,0,6,2','/test.m3u8')];
  if(link)items.unshift(tile('KRA.sk · Sdílené video','0,2,12,2','/kra/video'));
  return json({type:'pages',headline:'Kino doma · '+version,pages:[{items}]})
 }
 if(path==='/kra/video'&&link){r.writeHead(302,{Location:link});return r.end()}
 if(path==='/test.m3u8')return send(200,'application/vnd.apple.mpegurl',playlist);
 const part=path.slice(1);
 if(Object.hasOwn(segments,part))return send(200,'video/mp2t',Buffer.from(segments[part],'base64'));
 if(path!=='/test.mp4')return send(404,'text/plain','');
 r.setHeader('Accept-Ranges','bytes');let a=0,b=clip.length-1,code=200;
 if(q.headers.range){const m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.range);
 if(m){a=m[1]?+m[1]:Math.max(0,clip.length-Number(m[2]));if(m[1]&&m[2])b=Math.min(b,+m[2])}
 if(!m||a>b){r.setHeader('Content-Range','bytes */'+clip.length);return send(416,'text/plain','')}
 code=206;r.setHeader('Content-Range','bytes '+a+'-'+b+'/'+clip.length)}
 send(code,'video/mp4',clip.subarray(a,b+1))
}).listen(18746,process.env.BIND||'0.0.0.0');

