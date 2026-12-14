export let helperOrigin='';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
export let helperState='off';
export function startHelper(){
 helperState='starting';
 const child=spawn('python3',['-I','-B','-u','/app/helper.py'],{
   uid:1001,gid:1001,env:{PATH:'/usr/local/bin:/usr/bin:/bin',HOME:'/tmp'},stdio:['ignore','pipe','ignore']
 });
 const timer=setTimeout(()=>child.kill('SIGKILL'),65000);
 let check,closed=false;
 function stop(){
   helperOrigin='';closed=true;clearTimeout(timer);clearInterval(check);helperState='failed';
 }
 child.on('error',stop).on('exit',stop);
 createInterface({input:child.stdout}).on('line',line=>{
   const match=/^SC Helper server on (http:\/\/127\.0\.0\.1:\d{1,5})$/.exec(line);
   if(!match||closed||check)return;
   const probe=async()=>{
     try{
       const r=await fetch(match[1]+'/status',{redirect:'error',signal:AbortSignal.timeout(3000)});
       const s=await r.json();
       if(!r.ok||s.status!=='ok'||s.version!=='1.22.1')throw Error();
       if(!closed){clearTimeout(timer);helperOrigin=match[1];helperState='ready'}
     }catch{child.kill('SIGKILL');stop()}
   };
   check=setInterval(probe,30000);probe();
 });
}
