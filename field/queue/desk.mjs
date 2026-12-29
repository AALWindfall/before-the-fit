// Run the second question on the same notebook after the normal captured review.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
process.env.SPARK_HARNESS ||= fileURLToPath(new URL('../../.harness',import.meta.url));
const [output,folder,source,...rest]=process.argv.slice(2);
if(!output||!!folder!==!!source||rest.length)throw Error('Use node field/queue/desk.mjs NEW.json [CAPTURE_DIR trials.csv]');
if(fs.existsSync(output))throw Error('Choose a new output file.');
const {save}=await import('../batch.mjs');
const {loadDesk}=await import('../results.mjs');
const {collect}=await import('../local-router.mjs');
const {makeSupport}=await import('./companion.mjs');
const {follow}=await import('./ask.mjs');
const desk=folder?loadDesk(folder,source,false):loadDesk();
const run=await collect(async query=>{
 for(const row of desk.rows)await query(row.id,'clarify',follow(row.note));
});
const data=makeSupport(desk,run);
save(path.resolve(output),data);
console.log('Clarification check',run.rows.length,'local calls',data.seal);
