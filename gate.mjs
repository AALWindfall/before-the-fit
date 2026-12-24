// Minimal event adapter. Artifact and delivery logic come from SparkACEHarness core.
import fs from 'node:fs';
import path from 'node:path';
import {core,fileHash} from './spark.mjs';
import {checkBook,encodeBook} from './book.mjs';
const name='Review.xlsx';
export async function makeGate(cwd){
 const {registerArtifactTool}=await core('extension/artifact-tool');
 const {registerDeliveryGate}=await core('extension/delivery-gate');
 const {deliverableProblem,spreadsheetArithmeticProblem}=await core('policy/delivery-check');
 const tools=new Map(),handlers=new Map();
 const kernel={
  registerTool:t=>tools.set(t.name,t),getActiveTools:()=>[...tools.keys()],
  on:(k,fn)=>{if(handlers.has(k))throw Error('Duplicate callback');handlers.set(k,fn)}
 };
 const options={cwd:()=>cwd};
 registerArtifactTool(kernel,options);registerDeliveryGate(kernel,options);
 const emit=(type,event)=>handlers.get(type)({type,...event});
 await emit('input',{text:'Deliver a checkable workbook for the pendulum review.'});
 return async (stage,paths)=>{
  const call={toolName:'artifact',toolCallId:stage,args:{paths}};
  await emit('tool_execution_start',call);
  const result=await tools.get('artifact').execute(stage,call.args);
  await emit('tool_execution_end',{...call,isError:false,result});
  const verdict=await emit('agent_before_settle',{outcome:'completed',entries:[]});
  const independent=paths.map(p=>{
   const full=path.join(cwd,p);
   return deliverableProblem(full)||spreadsheetArithmeticProblem(full)||null;
  });
  const detail={stage,published:result.details.published,continue:verdict?.continue===true,
   feedback:verdict?.entries?.at(-1)?.content||null,independent};
  console.log(stage,detail.continue?'REPAIR':'no correction',detail.feedback||'');
  return detail;
 };
}
export async function exercises(data,cwd){
 // The new directory is private to this invocation. Never overwrite a user's workbook.
 fs.mkdirSync(cwd);
 const publish=await makeGate(cwd),file=path.join(cwd,name);
 const put=mode=>fs.writeFileSync(file,encodeBook(data,mode));
 put('headers');
 const fault=await publish('injected-headers',[name]);
 if(!fault.continue||!fault.independent[0])throw Error('Expected a header-only rejection');
 put();
 const repaired=await publish('repaired-same-path',[name]);
 if(repaired.continue||repaired.independent.some(Boolean))throw Error('Repair rejected');
 const fresh=await (await makeGate(cwd))('fresh-recheck',[name]);
 if(fresh.continue||fresh.independent.some(Boolean))throw Error('Fresh recheck rejected');
 const preserved=checkBook(file,data);
 const sha256=await fileHash(file);
 put('missing');
 const missing=await (await makeGate(cwd))('injected-missing-last',[name]);
 try{checkBook(file,data)}catch(e){missing.application=e.message}
 if(!missing.application)throw Error('Lost observation went undetected');
 console.log('On-disk comparison:',missing.application);
 // Rebuild even after a successful gate, then check the bytes that will actually ship.
 put();
 checkBook(file,data);
 if(await fileHash(file)!==sha256)throw Error('Unexpected regeneration mismatch');
 return {fault,repaired,fresh,missing,preserved,sha256};
}

