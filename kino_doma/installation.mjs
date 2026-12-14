import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {dirname,join} from 'node:path';

export function installationId(optionsPath=process.env.OPTIONS_PATH||'/data/options.json'){
 const file=join(dirname(optionsPath),'kino-installation-id');
 const candidate=randomUUID();
 try{
  writeFileSync(file,candidate,{flag:'wx',mode:0o600});
  return candidate;
 }catch(error){
  if(error.code==='ENOENT')return candidate;
  if(error.code!=='EEXIST')throw error;
 }
 const saved=readFileSync(file,'utf8').trim();
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(saved))throw Error('Invalid Kino doma installation ID');
 return saved;
}
