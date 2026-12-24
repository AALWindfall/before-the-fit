// Optional follow-up. Same approved weights, official Harness, runtime and decoding
// settings as the original run. The original host and its capture locks stay intact.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {base,harness,engine,checkpoint,core,settings,generation,pin,roundMs,hash,fileHash} from './spark.mjs';
import {axes,narrowRequest} from './questions.mjs';

export async function questionRun(groups) {
  const jobs=groups.flatMap(({name,rows})=>rows.filter(r=>r.propose).flatMap(({id,note})=>
    axes.map(axis=>({name,id,note,axis}))));
  if(!jobs.length) return {env:null,rows:[],acquired:0,released:0};
  const weights=path.resolve(process.env.SPARK_GGUF||path.join(base,'../weights',checkpoint.file));
  if(await fileHash(weights)!==checkpoint.sha256) throw Error('Unexpected weights');
  const manifest=file=>JSON.parse(fs.readFileSync(file,'utf8'));
  const {LlamaRuntime}=await core('model/llama-runtime');
  const {LocalModelGateway}=await core('model/local-gateway');
  const version=manifest(path.join(engine,'runtime-manifest.json')).commit;
  const pins=manifest(path.join(harness,'resources/local-model/runtime.json'));
  const temp=fs.mkdtempSync(path.join(base,'.look-'));
  const t0=performance.now();
  const runtime=new LlamaRuntime({directory:engine,root:temp,pin:pins});
  let model,acquired=0,released=0;
  const loopback=url=>new URL(url).hostname==='127.0.0.1';
  const gateway=new LocalModelGateway({acquire:async(id)=>{
    if(!model||id!==checkpoint.id||!loopback(model.baseURL)) throw Error('Unexpected local lease');
    acquired++;
    return {runtime:model,release:()=>{released++}};
  }});
  try {
    const device=(await runtime.devices()).split(/\r?\n/).find(x=>x.trim().startsWith(settings.device+':'));
    model=await runtime.start({filename:weights,model:{id:checkpoint.id},settings,
      cacheRamMiB:128,layout:'default',signal:AbortSignal.timeout(125000)});
    const local=await gateway.start();
    if(!loopback(local.baseURL)) throw Error('Expected local gateway');
    const env={platform:process.platform,os:os.release(),arch:process.arch,cpu:os.cpus()[0]?.model,
      ramGiB:+(os.totalmem()/2**30).toFixed(1),gpu:device?.split(' (')[0]?.trim()||'CPU',node:process.version,
      harness:pin,build:version,weights:checkpoint,settings,generation,startedMs:roundMs(performance.now()-t0)};
    console.log('Local second look',model.device,env.startedMs+' ms',jobs.length+' questions');
    const rows=[];
    for(const {name,id,note,axis} of jobs) {
      const body=JSON.stringify(narrowRequest(note,axis));
      const t=performance.now();
      const result=await fetch(local.baseURL+'/chat/completions',{method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json',authorization:'Bearer '+local.token},
        body,signal:AbortSignal.timeout(90000)});
      if(!result.ok) throw Error('Local inference failed '+result.status);
      const res=await result.json(), out=res.choices?.[0];
      rows.push({name,id,axis,raw:out?.message?.content??'',finish:out?.finish_reason||'missing',
        ms:roundMs(performance.now()-t),inTokens:res.usage?.prompt_tokens??null,
        outTokens:res.usage?.completion_tokens??null,request:hash(body)});
      if(rows.length%15===0) console.log('Local questions answered',rows.length,'/',jobs.length);
    }
    await gateway.stop();
    if(acquired!==rows.length||released!==rows.length) throw Error('Incomplete gateway record');
    return {env,rows,acquired,released,endUTC:new Date().toISOString()};
  } finally {
    try { await gateway.stop() } finally {
      try { await runtime.stop() } finally { fs.rmdirSync(temp) }
    }
  }
}
