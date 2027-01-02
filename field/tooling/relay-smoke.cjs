#!/usr/bin/env node
'use strict';
// Run at the repo root with Playwright. An optional --scan checks the rendered QR with sharp and jsQR.
// The default run opens two local pages, blocks the network and uses synthetic records only.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const scan=process.argv.includes('--scan');
const args=process.argv.slice(2).filter(x=>x!=='--scan');
const [html='docs/index.html',partner='docs/partner.html']=args;
const root=path.resolve(__dirname,'../..');
const file=f=>pathToFileURL(path.resolve(f)).href;
const read=f=>fs.readFileSync(path.join(root,'field',f));
const json=f=>JSON.parse(read(f));
const original=json('example/Decisions.json'),plan=json('relay/example/Plan.json'),reply=json('relay/example/Reply.json');
const fixtures=async f=>import(file(path.join(root,'field',f)));
const arr=(obj)=>Buffer.from(JSON.stringify(obj,null,2)+'\n');

async function run(){
 const {fragment,readFragment,receive,readPacket,makeReply,replyText}=await fixtures('relay/link.mjs');
 const {loadDesk}=await fixtures('results.mjs');
 const {comparePlans}=await fixtures('relay/exercise.mjs');
 const {other}=await comparePlans(loadDesk(),original,reply);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
   args:['--disable-background-networking','--no-first-run']});
 try{
  const ctx=await browser.newContext({offline:true,acceptDownloads:true,locale:'zh-CN',viewport:{width:1280,height:820}});
  const page=await ctx.newPage(),phone=await ctx.newPage(),bad=[];
  await page.bringToFront();
  for(const item of [page,phone]){
    item.setDefaultTimeout(7000);
    item.on('pageerror',e=>bad.push(e.message));
    item.on('console',m=>{if(m.type()==='error')bad.push(m.text())});
    item.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))bad.push(r.url().split('#')[0])});
  }
  const find=s=>page.locator(s);
  const wait=s=>find(s).first().waitFor({state:'visible'});
  const action=a=>find('[data-act="'+a+'"]:visible').last();
  const click=async a=>action(a).click();
  const text=s=>find(s).innerText();
  const close=async()=>{await click('close');await find('#drawer[open]').waitFor({state:'detached'})};
  const upload=async(a,name,buffer)=>{
   const [picker]=await Promise.all([page.waitForEvent('filechooser'),click(a)]);
   await picker.setFiles({name,mimeType:name.endsWith('.csv')?'text/csv':'application/octet-stream',buffer});
  };
  const download=async a=>{
   const [d]=await Promise.all([page.waitForEvent('download'),click(a)]);
   return fs.readFileSync(await d.path());
  };
  let count=0;
  const widths=[320,360,390,430,680,705,768,920,1024,1280,1440];
  async function layout(label){
   console.log("LAYOUT", label);
   for(const width of widths){
    await page.setViewportSize({width,height:829});
    const overflow=await page.evaluate(async()=>{
     await document.fonts.ready;
     const d=document.querySelector('dialog[open]');
     return [document.documentElement.scrollWidth-innerWidth,d?d.scrollWidth-d.clientWidth:0];
    });
    assert.deepEqual(overflow,[0,0],label+' at '+width+'px overflow '+overflow);++count;
   }
   await page.setViewportSize({width:1280,height:820});
  }
  async function verifyQR(){
   const expected=await find('#partnerLink').inputValue();
   const parsed=new URL(expected);
   assert.equal(parsed.origin+parsed.pathname,'https://aalwindfall.github.io/before-the-fit/partner.html');
   if(scan){
    const raw=await require('sharp')(await find('.partnerQR').screenshot()).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const qr=require('jsqr')(new Uint8ClampedArray(raw.data),raw.info.width,raw.info.height);
    assert.equal(qr?.data,expected,'QR should decode to exactly the displayed link');
   }
   return parsed;
  }
  for(const zh of [true,false]){
   const location=file(html)+(zh?'?lang=zh':'')+'#relay';
   await page.goto(location);await wait('.relayDesk');
   assert.equal(await find('.relayNote').count(),2);
   assert.equal((await text('.relayTable')).match(/9\.828014/g).length,2);
   await layout('start');
   await click('relay-spark:A1');assert.match(await text('#drawer .dialogBody > pre'),/clear/);await close();
   await click('relay-spark:A2');assert.match(await text('#drawer .dialogBody > pre'),/incident/);await close();
   await click('relay-try');await wait('.refused');
   assert.match(await text('.relayStatus'),zh?/串单/:/Wrong sheet/);
   await layout('refusal');
   await click('relay-means');assert.equal(await find('#drawer tbody tr').count(),6);await close();
   await click('relay-grid');await wait('#pairResult h3');await layout('matrix');
   assert.equal(await find('.swapMatrix button').count(),195);
   const pairs=json('relay/example/controls.json').cases;
   const chosen=zh?pairs:['count','lengths','fit','same'].map(g=>pairs.find(x=>x.group===g));
   let tried=0;
   for(const {kept,held,alternateKey} of chosen){
    if(++tried%50===0)console.log('Pairs',tried);
    await click('relay-pair:'+kept+'-'+held);
    await page.waitForFunction(key=>document.getElementById('pairResult').innerText.includes(key),alternateKey.slice(0,8).toUpperCase());
   }
   await close();await click('relay-dispatch');
   assert.equal(await find('#drawer tbody tr').count(),4);
   assert.match(await text('#drawer table'),/D35 \/ D37/);
   assert.deepEqual(JSON.parse(await download('relay-receipt')),json('dispatch/receipt.json'));
   await close();
   await click('return-send');await wait('.partnerQR');await layout('send');
   const target=await verifyQR();
   assert.equal(target.hash,fragment(plan));
   assert.deepEqual(await readFragment(target.hash),plan);
   await find('summary').filter({hasText:/Offline files|离线文件/}).click();
   assert((await download('return-app')).equals(fs.readFileSync(partner)),'The partner page must match the published standalone file');
   const keyed=(await download('return-sheet')).toString();
   assert.equal(keyed.split('\r\n')[0].split(',').length,7);
   assert.deepEqual(JSON.parse(await download('return-ticket')),plan);
   assert.deepEqual(JSON.parse(await download('return-original')),original);
   await phone.bringToFront();
   await phone.setViewportSize({width:390,height:844});
   await phone.goto(file(partner)+target.search+target.hash);
   await phone.locator('#prepare').waitFor();
   for(const [id,seconds] of [['R003','36.98'],['R001','26.93']]){
    await phone.locator('#cycles-'+id).fill('20');await phone.locator('#seconds-'+id).fill(seconds);
   }
   await phone.locator('#prepare').click();
   const token=await phone.locator('#reply').inputValue();
   await page.bringToFront();
   const packet=readPacket(token);
   const got=await receive(plan,packet);
   assert.deepEqual(got.map(x=>[x.id,x.seconds]),[['R001','26.93'],['R003','36.98']]);
   await click('return-inbox');await wait('#partnerReply');await layout('inbox');
   await find('#partnerReply').fill(replyText(other));await click('return-read');await wait('#returnWarning');
   assert.match(await text('#returnWarning'),zh?/另一份/:/Different review/);
   assert.equal(await find('.returnLine').count(),0);
   await find('#partnerReply').fill(token);await click('return-read');await wait('.returnLine');
   assert.equal(await find('.returnLine').count(),2);
   assert.equal(await find('.sparkLine').count(),0);
   assert.equal(await action('return-spark').count(),0);
   assert.match(await text('#drawer .notice'),/750 mm/);
   await click('return-use:R003');assert(await action('return-seal').isDisabled());await close();
   await click('return-resume');await wait('.returnLine');assert.equal(await action('return-use:R003').getAttribute('aria-pressed'),'true');
   await click('return-use:R001');await click('return-seal');await wait('.returnReport');
   assert.match(await text('.returnReport'),/3 → 1/);assert.match(await text('#drawer .notice'),/750 mm/);
   assert.deepEqual(JSON.parse(await download('return-json')).history,original);
   await close();await click('return-inbox');await wait('#partnerReply');
   const csv=keyed.replace('R002,750,,,,','R002,750,20,34.74,"<b>counts, checked</b>",');
   await upload('return-select','part.csv',Buffer.from(csv));await click('return-replace');await wait('.returnLine');
   assert.equal(await find('.returnLine').count(),1);
   assert.equal(await find('.returnReading small b').count(),0);
   assert.match(await text('.returnReading small'),/<b>counts, checked/);
   assert.equal(await find('.sparkLine').count(),0);
   await close();await click('return-exercise');await click('return-replace');await wait('.sparkLine');
   assert.match(await text('.replyOrder'),/R003 → R002 → R001/);
   assert.equal(await find('.sparkLine').count(),3);
   assert(await action('return-seal').isDisabled());
   await layout('preview');
   await find('.sparkLine summary').first().click();
   assert.match(await text('.sparkLine[open] .sparkReadings'),/未触架/);
   await click('return-use:R002');
   await find('#replyModel summary').click();
   const badReport=json('relay/spark/first.json');badReport.run.rows[0].raw='edited';
   await upload('return-spark','different.json',arr(badReport));await wait('#returnWarning');
   assert.match(await text('#returnWarning'),/星火|Spark/);
   await upload('return-spark','repeat.json',read('relay/spark/repeat.json'));
   await page.waitForFunction(()=>/已打开|capture opened/.test(document.getElementById('replyModel').textContent));
   assert.equal(await action('return-use:R002').getAttribute('aria-pressed'),'true');
   await click('return-use:R001');await click('return-use:R003');await click('return-seal');await wait('.returnReport');
   await layout('result');
   assert.match(await text('.returnReport'),/3 → 0/);
   assert.match(await text('.returnReport'),/9\.824512/);
   const book=await download('return-xlsx'),receipt=await download('return-json');
   assert(book.equals(read('example/After-repeats.xlsx')),'Workbook bytes');
   assert(receipt.equals(read('example/Repeat-receipt.json')),'Receipt bytes');
   assert.deepEqual(JSON.parse(await download('return-save-reply')),reply);
   await upload('return-verify','same.xlsx',book);
   await page.waitForFunction(()=>document.getElementById('returnCheck')?.textContent.length);
   assert.match(await text('#returnCheck'),zh?/一致/:/Matches/);
   await click('return-reconsider');await click('return-copy-review');await wait('.returnLine');
   assert(await action('return-seal').isDisabled());
   await click('return-use:R001');await click('return-use:R002');await click('return-hold:R003');
   await click('return-seal');await wait('.returnReport');
   assert.match(await text('#drawer .notice'),/850 mm/);assert.match(await text('.returnReport'),/3 → 1/);
   await close();
   console.log('PASS',zh?'zh':'en',chosen.length,'live recalculations, code, CSV, replacement, note match, workbook bytes and receipt.');
  }
  // Verify the same route using a new, isolated synthetic CSV.
  await click('local-files');
  const note='OnlyOnThisDesk';
  const csv=Buffer.from(['id,length_mm,cycles,seconds,note','P1,250,10,10.00,'+note,'P2,500,10,14.19,test','P3,750,10,17.34,test'].join('\r\n'));
  await upload('open-csv','example.csv',csv);await click('use-source');
  assert.equal(await action('return-send').count(),0);
  await click('decide:use');await click('commit');await wait('.repeatTools');
  const log=await download('ledger');
  await click('return-send');await wait('.partnerQR');
  const url=await verifyQR(),privatePlan=await readFragment(url.hash);
  assert.equal(privatePlan.demo,false);
  assert(!JSON.stringify(privatePlan).includes(note));assert(!(await text('#drawer')).includes(note));
  assert.equal(privatePlan.seal,JSON.parse(log).at(-1).seal);
  await close();
  await click('gaps');await click('return-inbox');await wait('#partnerReply');
  await upload('return-select','wrong.json',arr(reply));await wait('#returnWarning');
  assert.match(await text('#returnWarning'),/Different review/);
  const p=await makeReply(privatePlan,[{...privatePlan.slots[0],cycles:'20',seconds:'20.04',note:'Counts checked'}]);
  await upload('return-select','mine.json',arr(p));await wait('.returnLine');
  assert.equal(await find('.sparkLine').count(),0);
  await click('return-hold:'+p.readings[0].id);await click('return-seal');await wait('.returnReport');
  await close();assert((await download('ledger')).equals(log));
  await page.goto(file(html)+'#relay');await wait('.relayDesk');
  assert(!(await text('#app')).includes(note));await click('return-send');await wait('.partnerQR');
  assert.equal((await verifyQR()).hash,fragment(plan));await close();
  await click('to:notes');assert((await download('ledger')).equals(log));
  assert.deepEqual(bad,[]);
  console.log('PASS',browser.version(),count,'layout checks. Local CSV stayed separate, old decisions untouched, no external requests.',scan?'Four QR scans passed.':'');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
