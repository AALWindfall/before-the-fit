// One launch point for pinned upstream imports. Only "prepare" accesses GitHub.
// No credential, skill installation, weight download or external model service.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
if(!process.env.SPARK_HARNESS)process.env.SPARK_HARNESS=path.join(root,'.harness');
const {harness,pin,hash}=await import('./spark.mjs');
const required=JSON.parse(fs.readFileSync(path.join(root,'upstream.json'),'utf8'));
const op=process.argv[2],commands={replay:'build.mjs',capture:'capture.mjs',edge:'edge.mjs',challenge:'crosscheck.mjs',second:'crosscheck.mjs'};
if(op!=='prepare'&&!Object.hasOwn(commands,op))throw Error('Usage: node local.mjs prepare | replay OUT [CAPTURE_DIR] [SECOND_DIR] | capture OUT [CSV] | edge OUT | second OUT CAPTURE_DIR | challenge OUT');
const sources=Object.entries(required);
async function next(){
 while(sources.length){
  const [name,sha]=sources.shift();
  if(!/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(name)||name.includes('..'))throw Error('Invalid file name');
  const to=path.join(harness,name);
  if(!fs.existsSync(to)){
   if(op!=='prepare')throw Error('Missing '+name+'. Run node local.mjs prepare first.');
   const r=await fetch('https://raw.githubusercontent.com/XHToken/spark-ace-harness/'+pin+'/'+name,
    {redirect:'error',signal:AbortSignal.timeout(35000)});
   if(!r.ok)throw Error('HTTP '+r.status+' while provisioning '+name);
   const bytes=new Uint8Array(await r.arrayBuffer());
   if(hash(bytes)!==sha)throw Error('Upstream content mismatch for '+name);
   fs.mkdirSync(path.dirname(to),{recursive:true});
   fs.writeFileSync(to,bytes,{flag:'wx'});
  }
  if(hash(fs.readFileSync(to))!==sha)throw Error('Pin mismatch for '+name+'. Use unmodified LF files.');
 }
}
await Promise.all([next(),next(),next()]);
console.log('SparkACEHarness',pin,Object.keys(required).length,'files verified.');
if(op!=='prepare'){
 if(commands[op]!=='crosscheck.mjs')process.argv.splice(2,1);
 await import('./'+commands[op]);
}

