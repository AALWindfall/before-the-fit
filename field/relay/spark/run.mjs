// Run locally on one already validated plan and reply. Never overwrite a file.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.env.SPARK_HARNESS ||= fileURLToPath(new URL('../../../.harness',import.meta.url));
const [planFile,replyFile,out,...rest] = process.argv.slice(2);
if (!planFile || !replyFile || !out || rest.length)
  throw Error('Use node field/relay/spark/run.mjs Plan.json Reply.json NEW.json');
if (fs.existsSync(out)) throw Error('Choose a new output file.');
const {capture,readJSON} = await import('./capture.mjs');
let phase = 'reading local JSON';
try {
  const plan = readJSON(planFile), packet = readJSON(replyFile);
  phase = 'checking the plan, reply and local Spark setup';
  const report = await capture(plan,packet);
  phase = 'writing a new file';
  fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log('Captured',report.run.rows.length,'requests. Skipped',report.skipped.length,
    'blank notes. Keep this output with its private input files.');
} catch (error) {
  // No paths, raw replies or note fragments in public failure logs.
  console.error('Stopped while '+phase+'.',error?.code || error?.name || 'Error');
  process.exitCode = 1;
}
