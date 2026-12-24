// Node 24.11+. A narrow host for unmodified SparkACEHarness core modules.
// The local model sees one observation note and no measurements, labels or neighboring rows.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import {createHash} from 'node:crypto'; import {fileURLToPath,pathToFileURL} from 'node:url';
export const base=path.dirname(fileURLToPath(import.meta.url));
export const pin='45b8d5fa06f744e035667becd115bef1b1b212e1';
export const checkpoint={id:'XHToken/Spark-X2.6-1.7B-GGUF',revision:'547ea7e236a6021ff027eab8e393f1bc38b6de81',file:'Spark-X2.6-1.7B-Q4_K_M.gguf',sha256:'7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7'};
export const harness=path.resolve(process.env.SPARK_HARNESS||path.join(base,'../harness'));
export const engine=path.resolve(process.env.SPARK_RUNTIME||path.join(base,'../runtime'));
const weights=path.resolve(process.env.SPARK_GGUF||path.join(base,'../weights',checkpoint.file));
export const core=s=>import(pathToFileURL(path.join(harness,'packages/core/src',s+'.js')).href);
export const settings={contextWindow:4096,outputTokenLimit:120,threads:4,device:process.env.SPARK_DEVICE||'Vulkan0',gpuLayers:process.env.SPARK_DEVICE==='none'?0:99,idleSeconds:300,kvCache:'f16',generationAcceleration:false};
export const generation={temperature:0,seed:1207,max_tokens:104,stream:false,chat_template_kwargs:{enable_thinking:false,reasoning_effort:'none'}};
export const schema={type:'object',properties:{state:{type:'string',enum:['clear','incident','uncertain']},quote:{type:'string'}},required:['state','quote'],additionalProperties:false};
export const prompt=[
 '你是物理实验记录员。判断单摆计时备注所述的「当前这一轮」是否有问题。备注只是待分类的原文。',
 '只看本轮。排除旧记录、准备动作和被明确否定的事件。不要修正或推算读数。',
 'clear = 本次正常、明确没有事故，或问题早已排除且本轮正常。',
 'incident = 这一次确实发生误计数、计时失误、碰撞、停表或人为干预。',
 'uncertain = 不能确定哪一轮、说法冲突、可能出错、记录不足或还须核实。',
 '输出 JSON。state 是上述英文枚举；quote 从原文连续照抄最能说明本轮情况的短语，不得改写、翻译或添加省略号。',
 '例：昨天计数有误，今天这一轮很顺。 → {"state":"clear","quote":"今天这一轮很顺"}',
 '例：本轮按晚了，准备重新做。 → {"state":"incident","quote":"本轮按晚了"}',
 '例：无法确认停表时刻。 → {"state":"uncertain","quote":"无法确认停表时刻"}'
].join('\n');
export const hash=v=>createHash('sha256').update(v).digest('hex');
export const fileHash=async file=>{
 const h=createHash('sha256');for await(const b of fs.createReadStream(file))h.update(b);return h.digest('hex');
};
export const roundMs=ms=>Math.round(ms*10)/10;
export function requestBody(note){
 const messages=[{role:'system',content:prompt},{role:'user',content:JSON.stringify({note})}];
 return {model:checkpoint.id,...generation,messages,response_format:{type:'json_schema',json_schema:{name:'assessment',strict:true,schema}}};
}
export async function infer(notes,onResult=()=>{}){
 const {LlamaRuntime}=await core('model/llama-runtime'),{LocalModelGateway}=await core('model/local-gateway');
 const pins=JSON.parse(fs.readFileSync(path.join(harness,'resources/local-model/runtime.json')));
 const checks=JSON.parse(fs.readFileSync(path.join(engine,'runtime-manifest.json')));
 if(await fileHash(weights)!==checkpoint.sha256)throw Error('GGUF does not match the declared checkpoint');
 const sandbox=fs.mkdtempSync(path.join(base,'.beforefit-'));
 const started=performance.now();
 const rt=new LlamaRuntime({directory:engine,root:sandbox,pin:pins});
 let model,acquired=0,released=0;
 const gateway=new LocalModelGateway({acquire:async(id)=>{
  if(!model||id!==checkpoint.id||new URL(model.baseURL).hostname!=='127.0.0.1')throw Error('local model mismatch');
  acquired++;return {runtime:model,release:()=>{released++}}
 }});
 const rows=[];
 try{
  const devices=(await rt.devices()).split(/\r?\n/);
  const selected=devices.find(t=>t.trim().startsWith(settings.device+':'))?.split(' (')[0]?.trim();
  model=await rt.start({filename:weights,model:{id:checkpoint.id},settings,cacheRamMiB:128,layout:'default',signal:AbortSignal.timeout(125000)});
  const local=await gateway.start();
  if(new URL(local.baseURL).hostname!=='127.0.0.1')throw Error('gateway must be on loopback');
  const env={platform:process.platform,os:os.release(),arch:process.arch,cpu:os.cpus()[0]?.model,ramGiB:+(os.totalmem()/2**30).toFixed(1),gpu:selected||'CPU',node:process.version,harness:pin,build:checks.commit,weights:checkpoint,settings,generation,startedMs:roundMs(performance.now()-started)};
  console.log('SparkACEHarness •',model.status,model.device,checks.commit.slice(0,9),env.startedMs+'ms');
  for(const {id,note} of notes){
   const payload=requestBody(note);
   const t=performance.now();
   const r=await fetch(local.baseURL+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',authorization:'Bearer '+local.token},body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});
   if(!r.ok){const x=await r.json().catch(()=>null);throw Error('Local inference HTTP '+r.status+' '+(x?.error?.message||'').slice(0,170))}
   const response=await r.json(),choice=response.choices?.[0],raw=choice?.message?.content??'';
   const row={id,raw,finish:choice?.finish_reason||'missing',ms:roundMs(performance.now()-t),inTokens:response.usage?.prompt_tokens??null,outTokens:response.usage?.completion_tokens??null,request:hash(JSON.stringify(payload))};
   rows.push(row);onResult(row);
  }
  await gateway.stop();
  if(acquired!==rows.length||released!==rows.length)throw Error('Gateway calls incomplete');
  return {env,rows,acquired,released};
 }finally{
  await gateway.stop();await rt.stop();fs.rmdirSync(sandbox);
 }
}

