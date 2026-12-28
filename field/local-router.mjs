// General local, serial request adapter. No external endpoint or batch answer cache.
// SparkACEHarness owns both the model process and LocalModelGateway, as in spark.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {base,engine,checkpoint,core,settings,generation,pin,hash,fileHash,roundMs,harness} from '../spark.mjs';
import {confirmHarness} from './batch.mjs';

export function ask(prompt, note, fields, name='observation') {
  if(typeof note!=='string'||!note.trim()||note.length>240)throw Error('Bad note');
  const messages=[{role:'system',content:prompt},{role:'user',content:JSON.stringify({note})}];
  const schema={type:'object',properties:fields,required:Object.keys(fields),additionalProperties:false};
  return {model:checkpoint.id,...generation,messages,response_format:{type:'json_schema',json_schema:{name,strict:true,schema}}};
}
export async function collect(work){
  confirmHarness(harness);
  const gguf=path.resolve(process.env.SPARK_GGUF||path.join(base,'../weights',checkpoint.file));
  if(await fileHash(gguf)!==checkpoint.sha256)throw Error('Wrong GGUF');
  const {LlamaRuntime}=await core('model/llama-runtime'),{LocalModelGateway}=await core('model/local-gateway');
  const get=f=>JSON.parse(fs.readFileSync(f,'utf8'));
  const pins=get(path.join(harness,'resources/local-model/runtime.json'));
  const build=get(path.join(engine,'runtime-manifest.json')).commit;
  const profile=fs.mkdtempSync(path.join(base,'.trace-'));
  const started=performance.now();
  const rt=new LlamaRuntime({directory:engine,root:profile,pin:pins});
  let model,acquired=0,released=0;
  const loopback=url=>new URL(url).hostname==='127.0.0.1';
  const gw=new LocalModelGateway({acquire:async id=>{
    if(!model||id!==checkpoint.id||!loopback(model.baseURL))throw Error('Local model mismatch');
    ++acquired;
    return {runtime:model,release:()=>released++};
  }});
  try {
    const selected=(await rt.devices()).split(/\r?\n/).find(t=>t.trim().startsWith(settings.device+':'))?.split(' (')[0]?.trim();
    model=await rt.start({filename:gguf,model:{id:checkpoint.id},settings,cacheRamMiB:128,layout:'default',
      signal:AbortSignal.timeout(125000)});
    const local=await gw.start();
    if(!loopback(local.baseURL))throw Error('Unexpected nonlocal gateway');
    const env={platform:process.platform,os:os.release(),arch:process.arch,cpu:os.cpus()[0]?.model,
      ramGiB:+(os.totalmem()/2**30).toFixed(1),gpu:selected||'CPU',node:process.version,harness:pin,build,
      weights:checkpoint,settings,generation,startedMs:roundMs(performance.now()-started)};
    console.log('SparkACEHarness',model.status,model.device,env.startedMs+' ms');
    const rows=[];
    async function query(id,task,body){
      if(body.model!==checkpoint.id||body.messages.length!==2)throw Error('Expected one local prompt');
      const payload=JSON.stringify(body),start=performance.now();
      const response=await fetch(local.baseURL+'/chat/completions',{method:'POST',redirect:'error',
        headers:{'content-type':'application/json',authorization:'Bearer '+local.token},body:payload,
        signal:AbortSignal.timeout(90000)});
      if(!response.ok)throw Error('Local response '+response.status);
      const value=await response.json(),r=value.choices?.[0];
      const row={id,task,raw:r?.message?.content??'',finish:r?.finish_reason??'missing',ms:roundMs(performance.now()-start),
        inTokens:value.usage?.prompt_tokens??null,outTokens:value.usage?.completion_tokens??null,request:hash(payload)};
      rows.push(row);
      if(rows.length%50===0)console.log('Requests',rows.length,task);
      return row;
    }
    await work(query);
    await gw.stop();
    if(acquired!==rows.length||released!==rows.length)throw Error('Incomplete leases');
    return {env,rows,acquired,released,endUTC:new Date().toISOString()};
  } finally {
    try{await gw.stop()}finally{try{await rt.stop()}finally{fs.rmdirSync(profile)}}
  }
}
