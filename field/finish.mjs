// Generate a new workbook from a decision log and run the real local Harness
// delivery checks. Operates on new directories only. No inference or uploads.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.env.SPARK_HARNESS ||= path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../.harness');
const [out,log,csv,capture,...rest]=process.argv.slice(2);
if(!out||!log||rest.length||(csv&&!csv.endsWith('.csv')))throw Error('Use node field/finish.mjs NEW_DIRECTORY Decisions.json [trials.csv [CAPTURE_DIRECTORY]]');
const {getJSON,confirmHarness,save}=await import('./batch.mjs');
const {base,harness,hash}=await import('../spark.mjs');
const {makeGate}=await import('../gate.mjs');
const {verifyLedger}=await import('./review.mjs');
const {loadDesk}=await import('./results.mjs');
const {manualDesk}=await import('./bench.mjs');
const {cameraData}=await import('./measure.mjs');
const {checkReceiptBook,encodeReceiptBook}=await import('./booklet.mjs');
confirmHarness(harness);
if(fs.statSync(log).size>8e6)throw Error('Review log too large');
const data=capture?loadDesk(capture,csv,false):csv?await manualDesk(fs.readFileSync(csv)):loadDesk();
const history=await verifyLedger(data,getJSON(log));
const measures=data.demo?cameraData().rows:null;
const layout=getJSON(path.join(base,'layout.json'));
const buffer=await encodeReceiptBook(layout,data,history,measures);
if(buffer.length>15e6)throw Error('Export too large');
const dir=path.resolve(out);
fs.mkdirSync(dir);
const target='Before-the-Fit.xlsx',file=path.join(dir,target),ledger=path.join(dir,'Decisions.json');
save(ledger,history);
fs.writeFileSync(file,buffer,{flag:'wx'});
const gate=await makeGate(dir);
const report=await gate('from-review',[target]);
assert(!report.continue&&!report.independent.some(Boolean),'Harness requests review');
const bytes=fs.readFileSync(file);
const valid=await checkReceiptBook(bytes,layout,data,getJSON(ledger),measures);
assert.equal(hash(bytes),hash(buffer));
save(path.join(dir,'Verification.json'),{harness:data.env?.harness??(await import('../spark.mjs')).pin,
  mode:data.demo?'example':data.manual?'manual CSV':'private capture',source:data.source,report,valid,
  book:hash(bytes),receipt:hash(fs.readFileSync(ledger))});
console.log('Verified',valid.rows,'records in revision',valid.version,'| SHA-256',hash(bytes));
