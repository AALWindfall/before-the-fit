#!/usr/bin/env node
'use strict';

// Exercise the public standalone page through rendered controls, files and print DOM.
// No build step, model server, Harness invocation or installation is required here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');

const [file, rootArg, ...extra] = process.argv.slice(2);
if (extra.length || ['-h', '--help'].includes(file)) {
  console.log('Usage: node field/tooling/lab-smoke.cjs [HTML] [repository-root]');
  process.exit(extra.length ? 2 : 0);
}
const root = path.resolve(rootArg || path.join(__dirname, '../..'));
const html = path.resolve(file || path.join(root, 'docs/index.html'));
const url = pathToFileURL(html);
const read = name => fs.readFileSync(path.join(root, 'field', name));
const fixture = name => JSON.parse(read(name));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const firstRead = id => fixture('data/desk/base/first.json').rows.find(r => r.id === id).raw;

function controls(page) {
  const find = selector => page.locator(selector);
  const dialog = find('#drawer[open]');
  const selector = name => '[data-act="' + name + '"]:visible';
  const action = name => find(selector(name)).first();
  async function click(name) {
    const inside = dialog.locator(selector(name));
    await (await inside.count() ? inside.first() : action(name)).click();
  }
  async function open(view, lang = 'en') {
    const target = new URL(url);
    target.searchParams.set('lang', lang);
    if (view !== 'notes') target.hash = view;
    await page.goto(target.href);
    await find('main#main.' + view).waitFor();
    assert.equal(await find('html').getAttribute('lang'), lang === 'zh' ? 'zh-Hans' : 'en');
  }
  async function download(name) {
    const [item] = await Promise.all([page.waitForEvent('download'), click(name)]);
    const parts = [];
    for await (const chunk of await item.createReadStream()) parts.push(chunk);
    assert.ok(parts.length, 'Empty download for ' + name);
    return Buffer.concat(parts);
  }
  async function upload(name, filename, bytes) {
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), click(name)]);
    const mimeType = filename.endsWith('.csv') ? 'text/csv' : 'application/json';
    await picker.setFiles({ name: filename, mimeType, buffer: bytes });
  }
  return { page, find, action, click, open, download, upload,
    text: s => find(s).first().innerText(), close: () => click('close') };
}

async function start({ open, find, click, close, text, action, download, page }) {
  await open('start');
  if (path.basename(html).toLowerCase() === 'index.html') {
    assert.equal(await find('header a.watch').getAttribute('href'), './watch.html');
    await click('guide');
    assert.equal(await find('#drawer a[href="./minute.html"]').count(), 1);
    assert.equal(await find('#drawer a[href^="https://aalwindfall.github.io/"]').count(), 2);
    await close();
  }
  const originals = read('../trials.csv').toString('utf8').split(/\r?\n/).slice(1, 3)
    .map(line => line.split(',').slice(4).join(','));
  const notes = () => find('.pairCard .originalNote').allTextContents();
  assert.deepEqual(await notes(), originals);
  assert.equal(await find('.pairCard .gloss').count(), 2);
  await click('choose:A2');
  assert.equal(await text('.pairCard.picked .trialID'), 'A2');
  await click('language');
  assert.equal(await find('html').getAttribute('lang'), 'zh-Hans');
  assert.deepEqual(await notes(), originals);
  assert.equal(await find('.pairCard .gloss').count(), 0);
  assert.equal(await find('.pairCard mark').count(), 2);
  for (const id of ['A1', 'A2']) {
    await click('pair-raw:' + id);
    assert.equal(await text('#drawer pre'), firstRead(id));
    await close();
  }
  // Interleave practice with an unfinished decision. The final log covers all 30 rows.
  await click('to:notes');
  assert.equal(await text('.trialID'), 'F3');
  assert.ok(await action('commit').isDisabled());
  await click('decide:hold');
  await page.waitForTimeout(400); // Automatic advance ignores double clicks for 350 ms.
  await click('to:start');
  await click('choose:again');
  await click('choose:A1');
  await click('to:notes');
  assert.equal(await text('.trialID'), 'B3');
  await click('decide:use');
  await click('commit');
  assert.deepEqual(JSON.parse(await download('ledger')), fixture('example/Decisions.json'));
}

async function ask({ page, open, click, close, find, action, upload, text, download }) {
  await open('ask', 'zh');
  const list = () => find('.askRows [data-act] > b').allTextContents();
  assert.deepEqual(await list(), ['A4', 'B5', 'C4']);
  const capture = fixture('queue/desk.json');
  await click('ask-source');
  assert.equal(JSON.parse(await text('#drawer pre')).followUpSeal, capture.seal);
  await close();
  await click('ask-explain');
  assert.deepEqual(await find('#drawer .dialogBody > pre').allTextContents(),
    [firstRead('A4'), capture.run.rows.find(row => row.id === 'A4').raw]);
  await close();
  await find('#askLimit').selectOption('30');
  const all = await list();
  assert.equal(new Set(all).size, 30);
  await click('ask-row:' + all.at(-1));
  assert.ok(await find('.askRows [aria-pressed="true"]').evaluate(el => {
    const box = el.closest('.askRows').getBoundingClientRect(), r = el.getBoundingClientRect();
    return r.bottom > box.top && r.top < box.bottom;
  }), 'Active question is outside the list');
  await find('#askLimit').selectOption('1');
  await click('full-rank');
  assert.equal(await find('#drawer tbody tr').count(), 30);
  await click('ask-row:A1');
  assert.ok(await action('ask-open:A1').isVisible());

  // Check the printed selection synchronously before the temporary sheet is removed.
  async function printed() {
    return page.evaluate(() => {
      const original = window.print;
      let rows;
      window.print = () => {
        rows = [...document.querySelectorAll('#printSheet .questionSlip')].map(el =>
          [el.querySelector('strong').textContent.trim().split(/\s+/)[1], el.querySelector('p').textContent]);
      };
      try { document.querySelector('[data-act="print-questions"]').click(); }
      finally { window.print = original; }
      return rows;
    });
  }
  assert.deepEqual((await printed()).map(row => row[0]), ['A4']);
  await click('to:notes');
  await click('files');
  const note = '可能漏数？ <样例>';
  const csv = ['id,length_mm,cycles,seconds,note', 'A1,250,10,10,已核实无误',
    'F3,500,10,14.1,' + note, 'N,750,10,17,计时是否连续？', 'X,500,10,,'].join('\r\n');
  await upload('open-csv', 'synthetic.csv', Buffer.from(csv));
  await click('use-source');
  await click('to:ask');
  assert.equal(await find('#askLimit').inputValue(), '3');
  assert.deepEqual((await list()).slice(0, 2), ['F3', 'N']);
  assert.equal(await action('ask-source').count(), 0);
  assert.equal(await find('.askDetail .signalChip').count(), 1);
  assert.equal(await text('.askDetail .caseQuote b'), note);
  assert.deepEqual((await printed())[0], ['F3', note]);
  await click('ask-explain');
  assert.equal(await find('#drawer .dialogBody > pre').count(), 0);
  await close();
  await click('ask-open:F3');
  assert.equal(await text('.originalNote'), note);
  assert.ok(await action('commit').isDisabled());
  await click('decide:hold');
  await click('commit');
  const log = await download('ledger');
  assert.deepEqual(JSON.parse(log)[0].draft.items.map(x => x.choice), ['open', 'hold', 'open', 'block']);
  await click('to:ask');
  await click('to:queue');
  assert.ok(!(await text('#main')).includes(note));
  await click('to:notes');
  assert.deepEqual(await download('ledger'), log);
}

async function queue({ open, page, download, click, find }) {
  await open('queue');
  const summary = fixture('queue/summary.json'), keys = fixture('queue/key.json');
  const notes = fixture('queue/inputs.json'), gloss = fixture('queue/english.json');
  const replies = fixture('queue/first.json').rows;
  assert.deepEqual(JSON.parse(await download('queue-download')), summary);
  assert.equal(await find('#budget').inputValue(), '3');
  for (const [button, id] of [['show-loss', 'Q036'], ['show-win', 'Q058']]) {
    await click(button);
    assert.equal(await find('#questionId').inputValue(), id);
  }

  // The grid re-renders on every change. Use its current controls for the bulk read.
  const { entries, budgets } = await page.evaluate(() => {
    const get = s => document.querySelector(s);
    const all = s => [...document.querySelectorAll(s)];
    const options = s => all(s + ' option').map(o => o.value);
    const choose = (s, value) => {
      const select = get(s);
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const ids = section => [...section.querySelectorAll('[data-act^="question:"]')]
      .map(el => el.dataset.act.split(':')[1]);
    const entries = [], budgets = [];
    for (const value of options('#budget')) {
      choose('#budget', value);
      const pages = {};
      for (const batch of options('#batch')) {
        choose('#batch', batch);
        pages[batch] = all('.rankStrip').map(ids);
        if (value !== '12') continue;
        for (const id of options('#questionId')) {
          choose('#questionId', id);
          const note = get('.questionCard .caseQuote b').textContent;
          const english = get('.questionCard .caseQuote p').textContent;
          get('[data-act="q-data"]').click();
          const raw = all('#drawer[open] .dialogBody > pre').map(p => p.textContent);
          const reason = get('#drawer[open] .dialogBody > p').textContent;
          entries.push({ id, batch, note, english, raw, reason });
          get('#drawer').close();
        }
      }
      const scores = Object.fromEntries(all('.scoreBar').map(el =>
        [el.classList[1], Number(el.querySelector('b').textContent)]));
      budgets.push({ n: Number(value), pages, scores, missed: ids(get('.queueMiss')) });
    }
    return { entries, budgets };
  });
  assert.equal(entries.length, 120);
  assert.equal(new Set(entries.map(r => r.id)).size, 120);
  assert.equal(replies.length, 240);
  for (const entry of entries) {
    const id = entry.id, key = keys.find(r => r.id === id);
    assert.equal(entry.batch, key.batch, id);
    assert.equal(entry.note, notes.find(r => r.id === id).note, id);
    assert.equal(entry.english, gloss[id], id);
    assert.equal(entry.reason, key.reason, id);
    assert.deepEqual(entry.raw, replies.filter(r => r.id === id).map(r => r.raw), id + ' replies');
  }
  assert.deepEqual(budgets.map(b => b.n), Array.from({ length: 12 }, (_, i) => i + 1));
  for (const { n, pages, scores, missed } of budgets) {
    assert.equal(Object.keys(pages).length, 10);
    const selected = new Set();
    for (const { batch, results } of summary.perBatch) {
      assert.deepEqual(pages[batch], ['stack', 'words'].map(k => results[k].order.slice(0, n)),
        batch + ' with ' + n + ' slots');
      for (const id of pages[batch][0]) selected.add(id);
    }
    const missing = keys.filter(k => k.label === 'uncertain' && !selected.has(k.id));
    assert.deepEqual(missed.sort(), missing.map(k => k.id).sort(), 'Misses at ' + n);
    assert.equal(scores.stack, 30 - missing.length);
    for (const [method, stats] of Object.entries(summary.totals)) {
      assert.equal(scores[method], stats.hitAt[n - 1], method + ' score at ' + n);
    }
  }
}

async function proof({ open, click, close, download, find, text }) {
  await open('proof');
  const receipt = fixture('handoff/receipt.json');
  for (const [i, stage] of ['original', 'changed', 'restored'].entries()) {
    if (i) await click(i === 1 ? 'swap' : 'restore');
    const run = receipt.runs[i], result = run.result;
    const book = run.receipt.inputs.find(x => x.path === 'Before-the-Fit.xlsx');
    // Wait for the browser rebuild. The static explanation appears before its result.
    await find('.digestLine').filter({ hasText: book.sha256.slice(0, 12) }).waitFor();
    const actual = JSON.parse(await find('.labDetails pre').first().textContent());
    assert.equal(actual.stage, stage);
    assert.equal(actual.digest, book.sha256);
    assert.equal(actual.blocked, stage === 'changed');
    assert.deepEqual(actual.reads, result.witnesses.map(w =>
      ({ id: w.id, addr: w.choiceCell.split('!')[1], value: w.read })));
    assert.equal(actual.g, result.fromColumnI.g);
    assert.equal(actual.accepted, 15);
    assert.deepEqual(actual.lengths, i === 1 ? [450, 450, 750] : [450, 750, 850]);
    const plans = await find('.comparePlans > div').evaluateAll(rows =>
      rows.map(r => [...r.querySelectorAll('.tagMm')].map(el => Number(el.textContent))));
    assert.deepEqual(plans, [result.fromSeal.repeatMm, result.cachedPlan.repeatMm, actual.lengths]);
    await click('receipt');
    assert.deepEqual(JSON.parse(await text('#drawer pre')), run);
    if (i === 1) {
      assert.deepEqual(JSON.parse(await download('get-receipt')), receipt);
      assert.deepEqual(JSON.parse(await download('get-delivery')), fixture('example/Delivery.json'));
    }
    await close();
  }
}

async function bench({ open, click, close, download, upload, action, find, text }) {
  await open('bench', 'zh');
  const filename = 'dados-quarto-esfera-37.3cm.txt';
  const source = new TextDecoder().decode(read('camera/raw/' + filename));
  const lines = source.split(/\r?\n/);
  for (const n of [20, 10]) {
    await click('window-count:' + n);
    await click('window-row:C04');
    const csv = await download('window-csv'), evidence = JSON.parse(await download('window-record'));
    assert.deepEqual(csv, read('example/camera-' + n + '.csv'));
    assert.equal(evidence.csvSha256, digest(csv));
    assert.equal(evidence.cycles, n);
    assert.equal(evidence.rows.length, 12);
    assert.equal(evidence.rows.filter(row => row.seconds).length, n === 10 ? 12 : 11);
    assert.equal(new Set(evidence.rows.map(row => row.mm)).size, 11);
    const row = evidence.rows.find(r => r.id === 'C04');
    assert.equal(row.file, filename);
    assert.deepEqual([row.mm, row.crossings, row.available, row.names.length], [373, 19, 18, 2]);
    assert.equal(row.seconds, n === 10 ? '12.318836811' : '');
    assert.equal(row.cycles, n === 10 ? '10' : '');
    const pairs = p => [p.left, p.right];
    assert.deepEqual(pairs(row.head), [35, 36]);
    if (n === 10) assert.deepEqual(pairs(row.foot), [400, 401]);
    else assert.equal(row.foot, null);
    const brackets = [row.head, row.foot].filter(Boolean).map(p =>
      lines.slice(p.left - 1, p.right).join('\n'));
    assert.deepEqual(await find('main .windowFocus .bracket pre').allTextContents(), brackets);
    assert.equal((await download('window-file:C04')).toString('utf8'), source);
    await click('window-evidence:C04');
    assert.deepEqual(JSON.parse(await text('#drawer pre')), row);
    await close();

    // Enter through both paths. The unchanged CSV must retain its origin and limits.
    if (n === 20) await click('window-offer');
    else {
      await click('to:notes');
      await click('files');
      await upload('open-csv', 'timings.csv', csv);
    }
    await click('use-source');
    assert.equal(await find('#goal').inputValue(), '1');
    assert.ok(await action('commit').isDisabled());
    await click('notebook');
    await click('open:C04');
    assert.equal(await action('decide:use').count(), n === 10 ? 1 : 0);
    await click('archive-cell:C04');
    assert.deepEqual(await find('#drawer[open] .bracket pre').allTextContents(), brackets);
    await close();
    if (n === 20) {
      // A handwritten entry beside the archive is only a calculation exercise.
      for (const r of evidence.rows.filter(r => r.seconds)) {
        await click('notebook');
        await click('open:' + r.id);
        await click('decide:use');
      }
      await click('commit');
      await click('return-start');
      const caution = async () => {
        await find('#drawer .returnArchive').waitFor();
        assert.match(await text('#drawer .returnArchive'), /5°.*有效摆长.*不能作为实测结果/);
      };
      await caution();
      assert.equal(await find('.returnEntry').count(), 1);
      assert.match(await text('.returnEntry .returnLabel'), /373 mm/);
      await find('#ret-R001-cycles').fill('20');
      await find('#ret-R001-seconds').fill('24.10');
      await click('return-preview');
      await caution();
      await click('return-use:R001');
      await click('return-seal');
      const saved = await download('return-json');
      await caution();
      assert.match(await text('.returnReport'), /演示 g/);
      await close();
      await click('files');
      await upload('return-load', 'Repeat-receipt.json', saved);
      await caution();
      assert.match(await text('.returnReport'), /演示 g/);
      await close();
    }
    await click('to:ask');
    assert.equal(await action('print-questions').count(), 0);
    await click('to:bench');
  }
}

async function count({ open, click, close, download, action, find }) {
  await open('count');
  const frozen = await download('count-data');
  await click('count-pick:C029');
  await click('cf-open');
  assert.ok(await action('cf-value:0').isDisabled());
  // The submitted N and the final call are separate mentions of 32.
  await click('cf-cite:2');
  await click('cf-value:0');
  await click('cf-step:1');
  await click('cf-cite:3');
  await click('cf-value:2');
  await click('cf-step:2');
  await click('cf-cite:4');
  await click('cf-step:3');
  assert.ok(await action('cf-cite:4').isDisabled());
  await click('cf-cite:0');
  await click('cf-step:4');
  const record = JSON.parse(await download('cf-save'));
  assert.equal(record.id, 'C029');
  assert.equal(record.note, fixture('counting/inputs.json').find(row => row.id === 'C029').note);
  assert.equal(record.spark.fields.written, 16);
  assert.deepEqual(record.result, { cycles: 16, label: 'mismatch' });
  for (const [key, expected] of Object.entries({ start: 0, stride: 2, stop: 32, written: 32 })) {
    const { value, source } = record.answers[key];
    assert.equal(value, expected);
    assert.equal([...record.note].slice(source.from, source.to).join(''), source.quote);
  }
  assert.notEqual(record.answers.stop.source.from, record.answers.written.source.from);
  await click('cf-reset');
  await click('cf-step:4');
  assert.deepEqual(JSON.parse(await download('cf-save')).result, { cycles: null, label: 'ask' });
  await close();
  assert.equal(await find('#written').inputValue(), '16');
  assert.deepEqual(await download('count-data'), frozen);
}

async function repeats({ open, click, close, download, upload, action, find }) {
  await open('notes');
  await click('files');
  const original = read('example/Decisions.json');
  await upload('load', 'Decisions.json', original);
  await click('return-start');
  await click('return-practice');
  for (const id of ['R001', 'R002', 'R003']) {
    assert.ok(await action('return-seal').isDisabled());
    await click('return-use:' + id);
  }
  await click('return-seal');
  const receipt = await download('return-json'), workbook = await download('return-xlsx');
  assert.deepEqual(JSON.parse(receipt), fixture('example/Repeat-receipt.json'));
  assert.deepEqual(workbook, read('example/After-repeats.xlsx'));
  await close();
  assert.deepEqual(JSON.parse(await download('ledger')), JSON.parse(original));
  await open('notes');
  await click('files');
  await upload('return-load', 'Repeat-receipt.json', receipt);
  assert.deepEqual(await download('return-xlsx'), workbook);
  await close();
  assert.equal(await find('.gValue').count(), 0);
}

async function runCase(browser, test) {
  const phone = test === ask || test === count;
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', reducedMotion: 'reduce', acceptDownloads: true,
    isMobile: phone, hasTouch: phone,
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 800 }
  });
  const errors = [];
  try {
    await context.route('**/*', route => {
      const target = new URL(route.request().url());
      target.search = target.hash = '';
      if (target.href === url.href || ['data:', 'blob:', 'about:'].includes(target.protocol)) {
        return route.continue();
      }
      errors.push('Unexpected request ' + target.protocol);
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', socket => {
      errors.push('Unexpected WebSocket');
      return socket.close();
    });
    context.on('page', page => {
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    await test(controls(page));
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

async function main() {
  if (!fs.existsSync(html)) throw Error('Missing local HTML. Specify a public build.');
  if (!fs.existsSync(path.join(root, 'field/queue/summary.json'))) {
    throw Error('Missing fixtures. Pass the corresponding repository root after the HTML file.');
  }
  const { chromium } = require('playwright');
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
      '--disable-default-apps', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  const groups = [start, ask, queue, proof, bench, count, repeats];
  try {
    console.log('Offline lab | Node ' + process.versions.node + ' | Chromium ' + browser.version());
    for (const test of groups) {
      try {
        await runCase(browser, test);
        console.log('PASS ' + test.name);
      } catch (e) {
        process.exitCode = 1;
        console.error('FAIL ' + test.name + ' | ' + e.message.slice(0, 600));
        const frame = e.stack?.split('\n').find(line => line.includes('lab-smoke.cjs:'));
        if (frame) console.error(frame.trim());
      }
    }
  } finally {
    await browser.close();
  }
  if (!process.exitCode) console.log('PASS 7 groups | 120 ranking cases, 240 replies, 12 budgets');
}

main().catch(e => {
  console.error('FAIL | ' + e.message.split('\n')[0]);
  process.exitCode = 1;
});
