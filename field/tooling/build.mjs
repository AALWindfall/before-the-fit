// Rebuild the self-contained page. No CDN or online inference at run time.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import * as esbuild from 'esbuild';
import {gzipSync,strToU8} from 'fflate';
import {experiments,loadDesk} from '../results.mjs';
import {relayStudy} from '../relay/site.mjs';
import {supplement} from '../queue/site.mjs';
import {cameraData} from '../measure.mjs';
import {replay as countReplay} from '../counting/trial.mjs';
import {getJSON,here} from '../batch.mjs';
import {base} from '../../spark.mjs';
import {fit,positive} from '../../audit.mjs';
const [out,dir,file,...rest]=process.argv.slice(2);
if(!out||Boolean(dir)!==Boolean(file)||rest.length)throw Error('Use node field/tooling/build.mjs NEW.html [CAPTURE_DIR trials.csv]');
const ui=path.join(here,'ui'),read=f=>fs.readFileSync(path.join(ui,f),'utf8');
const options={entryPoints:[path.join(ui,'main.mjs')],bundle:true,platform:'browser',format:'iife',
  target:'es2021',legalComments:'none',minify:true,write:false,charset:'utf8',
  plugins:[{name:'share-ols',setup(build){
    // Reuse the original pure functions. Never include Node I/O or a model server in the page.
    build.onLoad({filter:/[\\/]audit\.mjs$/},()=>({contents:'export '+fit.toString()+'\nexport '+positive.toString(),loader:'js'}));
    build.onLoad({filter:/[\\/]records\.mjs$/},args=>{
      const source=fs.readFileSync(args.path,'utf8');
      const start=source.indexOf('const header='),end=source.indexOf('export const payloadHash');
      if(start<0||end<=start)throw Error('CSV reader has changed.');
      return {contents:source.slice(start,end),loader:'js'};
    });
  }}]};
const {outputFiles}=await esbuild.build(options);
const desk=dir?loadDesk(dir,file,false):loadDesk();
const studies=experiments();
const camera=cameraData();
const original=getJSON(path.join(here,'example','Delivery.json'));
const layout=getJSON(path.join(base,'layout.json'));
const payload={desk,studies,camera,layout,original,counting:countReplay(),...await relayStudy(),...supplement(desk,dir,file)};
const packed=Buffer.from(gzipSync(strToU8(JSON.stringify(payload)),{level:8,mtime:0})).toString('base64');
const code=outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const require=createRequire(import.meta.url);
const libs=fs.readFileSync(path.resolve(path.dirname(require.resolve('fflate')),'../LICENSE'),'utf8');
const notices=[libs,read('../tooling/QR-LICENSE.txt'),read('type/manrope-license.txt'),read('type/source-serif-4-license.txt')].join('\n\n').replaceAll('<','&lt;');
const css=(read('studio.css')+'\n'+read('return.css')+'\n'+read('lab.css')+'\n'+read('confirm.css')+'\n'+read('witness.css')+'\n'+read('relay.css')).replace(/URL\(([\w-]+\.woff2)\)/g,(_,f)=>'url("data:font/woff2;base64,'+fs.readFileSync(path.join(ui,'type',f)).toString('base64')+'")');
const html='<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f7f6f2">'+
  '<meta name="description" content="Decide which pendulum trials to keep before the fit is visible. Check the original note, local Spark replies and camera timestamps.">'+
  '<meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; img-src data: blob:; media-src blob:; connect-src \'none\'; base-uri \'none\'; object-src \'none\'; form-action \'none\'">'+
  '<title>Before the Fit · 单摆复核</title><link rel="icon" href="data:,"><style>'+css+'</style></head><body>'+
  '<div id="app"><main>Before the Fit · Opening the local record…</main></div><noscript>Please enable JavaScript to review these records.</noscript>'+
  '<dialog id="drawer"></dialog><div id="toast" role="status" aria-live="polite"></div><div id="announce" class="sr" aria-live="polite"></div>'+
  '<script type="application/octet-stream" id="pack">'+packed+'</script><script>'+code+'</script>'+
  '<template id="credits"><pre>'+notices+'</pre></template></body></html>\n';
fs.writeFileSync(out,html,{flag:'wx'});
console.log('Built',path.basename(out),Buffer.byteLength(html),'bytes',desk.demo?'public demo':'PRIVATE source attached');
