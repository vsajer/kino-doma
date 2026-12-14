import http from 'node:http';
import fs from 'node:fs';
const clip=Buffer.from(fs.readFileSync('test.b64','ascii'),'base64'),data=JSON.parse(fs.readFileSync('catalog.json','utf8').trim());
const page=fs.readFileSync('index.html');
http.createServer((q,r)=>{
 const host=q.headers.host||'';
 if(!/^[a-zA-Z0-9.-]+(:[0-9]+)?$/.test(host)){r.writeHead(400);return r.end()}
 const path=q.url.split('?')[0],url='http://'+host;
 const send=(code,type,b)=>{r.writeHead(code,{'Content-Type':type,'Content-Length':Buffer.byteLength(b),'X-Content-Type-Options':'nosniff'});r.end(q.method==='HEAD'?undefined:b)};
 const json=o=>send(200,'application/json',JSON.stringify(o));
 r.setHeader('Access-Control-Allow-Origin','*');
 r.setHeader('Access-Control-Allow-Headers','Range, Content-Type');
 if(q.method==='OPTIONS'){r.writeHead(204);return r.end()}
 if(!['GET','HEAD'].includes(q.method))return send(405,'text/plain','');
 if(path==='/')return send(200,'text/html; charset=utf-8',page);
 if(path==='/catalog.json')return json(data);
 if(path==='/msx/start.json')return json({name:'Kino doma',version:'1.0.0',parameter:'content:'+url+'/msx/test.json'});
 if(path==='/msx/test.json')return json({type:'pages',headline:'Kino doma',pages:[{items:[{type:'default',layout:'0,0,6,3',label:'Test videa • 12 sekund',icon:'play-circle-outline',action:'video:'+url+'/test.mp4'}]}]});
 if(path!=='/test.mp4')return send(404,'text/plain','');
 r.setHeader('Accept-Ranges','bytes');let a=0,b=clip.length-1,code=200;
 if(q.headers.range){const m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.range);
 if(m){a=m[1]?+m[1]:Math.max(0,clip.length-Number(m[2]));if(m[1]&&m[2])b=Math.min(b,+m[2])}
 if(!m||a>b){r.setHeader('Content-Range','bytes */'+clip.length);return send(416,'text/plain','')}
 code=206;r.setHeader('Content-Range','bytes '+a+'-'+b+'/'+clip.length)}
 send(code,'video/mp4',clip.subarray(a,b+1))
}).listen(18746,process.env.BIND||'0.0.0.0');

