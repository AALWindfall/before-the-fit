// Read-only. The published pair can be checked in a fresh checkout with
// Node alone. Other workbooks require the pinned fflate dependency.
import {readFileSync,statSync} from 'node:fs';
import {manualDesk} from './bench.mjs';
import {loadDesk} from './results.mjs';
import {sha} from './review.mjs';
import {verifyReturn} from './return.mjs';

const sample={
  receipt:'6df49bd662e1721b64d4f1f352978c11c6bf549c262a173a562bdd159b4e0284',
  book:'13b9bc17324bbb7d9b6ddb3e18b67b144a617619dcc8837219acbd22b9cfc5a2'
};
const local=name=>new URL(name,import.meta.url);
const usage='node field/verify-return.mjs [RECEIPT.json WORKBOOK.xlsx [SOURCE.csv [CAPTURE_DIRECTORY]]]';
function check(ok,message){
  if(!ok)throw Object.assign(new Error(message),{display:true});
}
function read(path,limit){
  const file=statSync(path);
  check(file.isFile()&&file.size>0&&file.size<=limit,'Unexpected file type or size.');
  return readFileSync(path);
}
const decode=bytes=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));

// A second calculation for this particular teaching example. Work from
// the literal measurements and kept IDs, without the application's fit().
function checkTeachingRun(data,snapshot){
  const groups=new Map();
  const included=new Set(snapshot.draft.items.filter(r=>r.choice==='use').map(r=>r.id));
  for(const r of data.rows){
    if(!included.has(r.id))continue;
    const x=Number(r.length)/1000;
    if(!groups.has(x))groups.set(x,[]);
    groups.get(x).push((Number(r.seconds)/Number(r.cycles))**2);
  }
  check(groups.size===6&&[...groups.values()].every(g=>g.length===3),'Unexpected counts in the exercise.');
  const mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
  const xs=[...groups.keys()],ys=[...groups.values()].map(mean);
  const slope=(mean(xs.map((x,i)=>x*ys[i]))-mean(xs)*mean(ys))/(mean(xs.map(x=>x*x))-mean(xs)**2);
  const gravity=4*Math.PI**2/slope;
  check(Math.abs(gravity-snapshot.result.g)<1e-9&&snapshot.result.gap===0,'Unexpected fit or remaining repeats.');
}

let step='reading the receipt and workbook';
async function verify(args){
  if(args.length===1&&['-h','--help'].includes(args[0]))return console.log(usage);
  check([0,2,3,4].includes(args.length),usage);
  const [json=local('example/Repeat-receipt.json'),xlsx=local('example/After-repeats.xlsx'),csv,capture]=args;
  const raw=read(json,8e6),book=read(xlsx,15e6),receipt=decode(raw);
  const published=await sha(raw)===sample.receipt&&await sha(book)===sample.book;
  step='loading the original source';
  const source=!csv?loadDesk():capture?loadDesk(capture,csv,false):await manualDesk(read(csv,1.5e6));
  step='replaying the parent and the new decisions';
  const {data,ledger}=await verifyReturn(source,receipt);
  if(!args.length)check(published,'A published example file differs from this revision.');
  if(published)checkTeachingRun(data,ledger[0]);
  step='checking the workbook';
  let writer;
  try{writer=await import('./booklet.mjs')}
  catch(e){
    if(e.code!=='ERR_MODULE_NOT_FOUND'||!e.message.includes('fflate'))throw e;
    check(published,'Install the locked dependency with npm ci to rebuild a custom workbook.');
  }
  if(writer){
    const layout=decode(read(local('../layout.json'),1e6));
    const expected=await writer.encodeReceiptBook(layout,data,ledger,null);
    check(book.equals(expected),'The workbook differs from the original export for this receipt.');
    await writer.checkReceiptBook(book,layout,data,ledger,null);
  }
  const prior=receipt.history.at(-1),after=ledger[0].result;
  console.log('PASS |',data.demo?'practice notebook':'local notebook','| original V'+prior.revision,
    '| repeats entered',receipt.readings.length,'| kept',prior.result.accepted,'→',after.accepted,
    '| gaps',prior.result.gap,'→',after.gap,'| g',after.g??'unresolved');
  if(published)console.log('PASS | Published SHA-256 pair, counts and separate fit calculation');
  console.log(writer?'PASS | Byte-identical workbook rebuild and part check':'Workbook rebuild skipped. Install fflate with npm ci for this additional check.');
}
try{await verify(process.argv.slice(2))}
catch(e){
  // Keep private notes, paths and raw parser excerpts out of the report.
  console.error('FAIL |',e.display?e.message:'Stopped while '+step+'. Check the original source, receipt and unchanged export.');
  process.exitCode=1;
}
