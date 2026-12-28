#!/usr/bin/env node
'use strict';

// Node 24 + Playwright. Exercise a locally built public page with networking blocked.
// This checks browser replay and downloads. It never starts Spark or a Harness process.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');

const [htmlArg, rootArg, ...extra] = process.argv.slice(2);
if (extra.length || ['-h', '--help'].includes(htmlArg)) {
  console.log('Usage: node field/tooling/smoke.cjs [HTML] [repository-root]');
  console.log('Defaults to docs/index.html in the repository containing this script.');
  process.exit(extra.length ? 2 : 0);
}
const root = path.resolve(rootArg || path.join(__dirname, '../..'));
const html = path.resolve(htmlArg || path.join(root, 'docs/index.html'));
const read = file => fs.readFileSync(path.join(root, 'field', file));
const fixture = file => JSON.parse(read(file));
const hash = data => createHash('sha256').update(data).digest('hex');
const header = 'id,length_mm,cycles,seconds,note';
const csv = rows => Buffer.from('\uFEFF' + [header, ...rows].join('\r\n') + '\r\n');
const lines = data => data.toString('utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
const sample = 'dados-quarto-esfera-37.3cm.txt';
const fields = ['start', 'stride', 'stop', 'written'];

// Keep imports in memory. Chromium uses an ephemeral profile. Playwright removes
// each context's downloads when it closes, even if an assertion fails.
function controls(page) {
  const byAction = name => '[data-act="' + name + '"]';
  const loc = selector => page.locator(selector).first();
  const action = name => loc(byAction(name) + ':visible');
  const text = selector => loc(selector).innerText();
  const value = selector => loc(selector).inputValue();
  const choose = (selector, option) => loc(selector).selectOption(String(option));
  const dialog = page.locator('#drawer[open]');
  async function click(name) {
    const modalButton = dialog.locator(byAction(name));
    await (await modalButton.count() ? modalButton.first() : action(name)).click();
  }
  async function dismiss() {
    await dialog.locator(byAction('close')).first().click();
    await dialog.waitFor({ state: 'hidden' });
  }
  async function open(lang = 'en', fragment = '') {
    const url = pathToFileURL(html);
    url.searchParams.set('lang', lang);
    url.hash = fragment;
    await page.goto(url.href);
    await loc('main#main').waitFor();
    assert.equal(await loc('html').getAttribute('lang'), lang === 'zh' ? 'zh-Hans' : 'en');
  }
  async function download(name) {
    const [file] = await Promise.all([page.waitForEvent('download'), click(name)]);
    const parts = [];
    for await (const part of await file.createReadStream()) parts.push(part);
    const bytes = Buffer.concat(parts);
    assert.ok(bytes.length, name + ' download was empty');
    return bytes;
  }
  async function upload(actionName, name, buffer) {
    const types = { csv: 'text/csv', json: 'application/json', txt: 'text/plain',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    const [picker] = await Promise.all([page.waitForEvent('filechooser'), click(actionName)]);
    await picker.setFiles({ name, mimeType: types[path.extname(name).slice(1)], buffer });
  }
  async function checkFile(actionName, name, buffer, shouldPass) {
    await upload(actionName, name, buffer);
    await dialog.locator('.notice').first().waitFor();
    const rejected = await dialog.locator('.notice.warn').count() > 0;
    assert.equal(rejected, !shouldPass, actionName + ' ' + name + ' / ' + await text('#dialogHeading'));
    await dismiss();
  }
  async function commit() {
    await click('commit');
    await loc('.gValue').waitFor();
    return text('.gValue');
  }
  async function example() {
    assert.equal(await text('.trialID'), 'F3');
    assert.ok(await action('commit').isDisabled());
    await click('decide:hold');
    assert.equal(await text('.trialID'), 'B3');
    // The page deliberately ignores the next 350 ms of input after auto-advance.
    await page.waitForTimeout(400);
    await click('decide:use');
    assert.ok(await action('commit').isEnabled());
  }
  return { page, loc, action, dialog, text, value, choose, click, dismiss, open, download,
    upload, checkFile, commit, example };
}

async function notebook(ui) {
  const { page, loc, action, text, click, open, dismiss, example, commit, download,
    checkFile, upload, dialog } = ui;
  await open();
  await click('raw:F3');
  const first = fixture('data/desk/base/first.json').rows.find(x => x.id === 'F3');
  assert.equal(await text('#drawer pre'), first.raw);
  await dismiss();
  await example();
  assert.match(await commit(), /^9\.82801\b/);
  const book1 = await download('xlsx'), log1 = await download('ledger');
  const delivered = fixture('example/Delivery.json');
  assert.equal(hash(book1), delivered.book);
  assert.equal(hash(log1), delivered.receipt);
  assert.deepEqual(book1, read('example/Before-the-Fit.xlsx'));
  assert.deepEqual(log1, read('example/Decisions.json'));
  const [v1] = JSON.parse(log1);
  assert.equal(v1.seal, delivered.valid.seal);
  assert.deepEqual([v1.result.accepted, v1.result.gap, v1.result.examples], [15, 3, 26]);
  await click('revise');
  await click('notebook');
  await click('open:F3');
  await click('decide:use');
  assert.match(await commit(), /^9\.80650\b/);
  const book2 = await download('xlsx'), log2 = await download('ledger');
  const revisions = JSON.parse(log2);
  assert.equal(revisions.length, 2);
  assert.deepEqual(revisions[0], v1);
  assert.equal(revisions[1].parent, v1.seal);
  assert.equal(revisions[1].result.gap, 2);
  assert.notEqual(hash(book2), hash(book1));
  await click('history');
  await click('version:0');
  assert.match(await text('.gValue'), /^9\.82801\b/);
  assert.deepEqual(await download('xlsx'), book1);
  assert.deepEqual(await download('ledger'), log1);
  await checkFile('test-book', 'v1.xlsx', book1, true);
  await checkFile('test-book', 'v2.xlsx', book2, false);
  await click('history');
  await click('version:1');
  await checkFile('test-book', 'v2.xlsx', book2, true);

  // A damaged result cannot replace a valid review. A clean log restores both revisions.
  revisions[1].result.g = 99;
  await click('files');
  await checkFile('load', 'changed.json', Buffer.from(JSON.stringify(revisions)), false);
  assert.deepEqual(await download('ledger'), log2);
  await page.reload();
  await click('blank');
  assert.ok(await action('commit').isDisabled());
  await click('files');
  await upload('load', 'review.json', log2);
  await dialog.waitFor({ state: 'hidden' });
  assert.match(await text('.gValue'), /^9\.80650\b/);
  assert.deepEqual(await download('xlsx'), book2);
  await click('to:study');
  await click('to:count');
  await click('count-pick:C029');
  await loc('#written').fill('32');
  await click('to:notes');
  assert.deepEqual(await download('ledger'), log2, 'Counting edits must leave the review intact');
}

async function manual(ui) {
  const { loc, action, click, open, text, choose, upload, dialog, dismiss, commit, download, checkFile } = ui;
  const source = csv([
    'R001,250,10,10,"计时正常, 写了""同向""。"',
    'B,562.5,10,15,核对无误。',
    'C,1000,10,20,计数正确。',
    'D,1000,10,,缺少读数。',
    'E,562.5,10.5,15,非完整周期。',
    'F,250,10,10.1,有人碰了摆线。'
  ]);
  await open('zh');
  await click('files');
  assert.equal(lines(await download('template'))[0], header);
  await upload('open-csv', 'manual.csv', source);
  await action('use-source').waitFor();
  assert.ok((await text('#drawer')).includes(hash(source).slice(0, 12)));
  await click('use-source');
  assert.match(await text('.modelSummary'), /未调用模型/);
  assert.equal(await text('.originalNote'), '计时正常, 写了"同向"。');
  assert.ok(await action('commit').isDisabled());
  await choose('#goal', 2);
  for (const id of ['R001', 'B', 'C', 'D', 'E', 'F']) {
    await click('notebook');
    await click('open:' + id);
    if (['D', 'E'].includes(id)) assert.equal(await action('decide:use').count(), 0);
    else await click(id === 'F' ? 'decide:hold' : 'decide:use');
  }
  await choose('#reason', 'interference');
  // The three selected lengths satisfy T² = 4L exactly, so g should equal π².
  assert.match(await commit(), /^9\.86960\b/);
  assert.equal(await loc('.miniCompare').count(), 0);
  const book = await download('xlsx'), log = await download('ledger');
  const [v] = JSON.parse(log);
  assert.deepEqual(v.draft.items.map(x => x.choice), ['use', 'use', 'use', 'block', 'block', 'hold']);
  assert.equal(v.draft.items.at(-1).reason, 'interference');
  assert.ok(Math.abs(v.result.g - Math.PI ** 2) < 1e-9);
  await checkFile('test-book', 'manual.xlsx', book, true);
  await click('gaps');
  const repeats = lines(await download('repeat-csv:0'));
  assert.deepEqual(repeats, [header, 'R002,250,,,', 'R003,562.5,,,', 'R004,1000,,,']);
  await dismiss();
  await click('files');
  await checkFile('load', 'foreign.json', read('example/Decisions.json'), false);
  await click('files');
  await checkFile('open-csv', 'duplicate.csv', csv(['X,250,10,10,ok', 'x,250,10,10,ok']), false);
  assert.deepEqual(await download('ledger'), log);
  await click('files');
  await upload('load', 'manual.json', log);
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(await download('xlsx'), book);

  // Append measurements to the original source. Reopening must start a new review.
  const additions = repeats.slice(1).map((line, i) => line.slice(0, -3) + ',10,' + [10, 15, 20][i] + ',补测');
  const amended = csv([...lines(source).slice(1), ...additions]);
  await click('files');
  await upload('open-csv', 'completed.csv', amended);
  await click('use-source');
  assert.ok(await action('commit').isDisabled());
  await click('files');
  await checkFile('load', 'stale.json', log, false);

  // At the row limit, a per-length target of three yields three batches of 500.
  const full = Array.from({ length: 500 }, (_, i) => 'N' + i + ',' + (300 + i) + ',10,17.5,待核实');
  await click('files');
  await checkFile('open-csv', 'over.csv', csv([...full, 'N500,800,10,17.5,待核实']), false);
  await click('files');
  await upload('open-csv', 'full.csv', csv(full));
  await click('use-source');
  await click('decide:hold');
  assert.match(await commit(), /^—/);
  await click('gaps');
  assert.match(await text('#drawer .micro'), /500/);
  const ids = new Set();
  for (let batch = 0; batch < 3; ++batch) {
    const block = lines(await download('repeat-csv:' + batch));
    assert.equal(block.length, 501);
    assert.equal(block.shift(), header);
    for (const line of block) ids.add(line.split(',')[0]);
  }
  assert.equal(ids.size, 1500, 'Repeat IDs collided across batches');
  await dismiss();
  await click('files');
  await click('original');
  await click('use-source');
  assert.equal(await text('.trialID'), 'F3');
  assert.match(await text('.modelSummary'), /Spark/);
}

// Bulk comparisons use the rendered controls and events. No access to the
// application's in-memory dataset, scoring functions or internal state.
async function displayedCases(page, counting = false) {
  return page.evaluate(({ counting, fields }) => {
    const get = selector => document.querySelector(selector);
    const select = counting ? '#countCase' : '#record';
    const raw = counting ? 'count-raw' : 'studyraw';
    const ids = [...document.querySelectorAll(select + ' option')].map(o => o.value);
    return ids.map(id => {
      const list = get(select);
      list.value = id;
      list.dispatchEvent(new Event('change', { bubbles: true }));
      const note = get('.caseQuote b').textContent;
      const values = counting ? fields.map(k => get('#' + k).value)
        : get('.casePanel .notice p').textContent;
      get('[data-act="' + raw + '"]').click();
      const replies = [...document.querySelectorAll('#drawer[open] .dialogBody > pre')].map(p => p.textContent);
      get('#drawer').close();
      return { id, note, values, replies };
    });
  }, { counting, fields });
}

async function studies(ui) {
  const { page, loc, click, open, text, choose, dismiss, download } = ui;
  await open('zh', 'study');
  const groups = [
    ['blind', 'unseen', 'run-a', { miss: 1, extra: 41, all: 132 }],
    ['fresh', 'holdout', 'test-a/base', { changed: 12, miss: 4, extra: 30, all: 201 }]
  ];
  for (const [group, dataset, capture, filters] of groups) {
    await click('group:' + group);
    const first = fixture('data/' + capture + '/first.json').rows;
    const key = fixture('data/' + dataset + '/key.json');
    const inputs = fixture('data/' + dataset + '/inputs.json');
    const alt = group === 'fresh' ? fixture('data/test-a/alternative.json').rows : [];
    for (const [filter, size] of Object.entries(filters)) {
      await choose('#studyList', filter);
      assert.equal(await page.locator('#record option').count(), size, group + ' / ' + filter);
    }
    const rows = await displayedCases(page);
    assert.deepEqual(rows.map(r => r.id), inputs.map(r => r.id));
    for (const [i, row] of rows.entries()) {
      assert.equal(row.note, inputs[i].note, row.id);
      assert.equal(row.values, key.find(x => x.id === row.id).reason, row.id);
      const expected = [first[i].raw];
      if (alt.length) expected.push(alt[i].raw);
      assert.deepEqual(row.replies, expected, row.id + ' captured text');
    }
    await click('studyinfo');
    await loc('#drawer[open] details').waitFor();
    await dismiss();
  }
  assert.deepEqual(JSON.parse(await download('studydata')), fixture('data/summary.json'));
  await click('delivery');
  assert.ok((await text('#drawer')).includes('sheet2.xml'));
  await dismiss();
  await click('p17');
  assert.match(await text('#dialogHeading'), /P17/);
  await dismiss();
  for (const [id, cycles] of [['U040', '15'], ['U066', '19']]) {
    await click('miss:' + id);
    await click('counter');
    assert.equal(await text('#countOut strong'), cycles);
    if (id === 'U040') await dismiss();
  }
  await click('to:count');
  assert.equal(await loc('#countCase').inputValue(), 'C006');
}

async function counts(ui) {
  const { page, loc, click, open, text, value, choose, dismiss, download } = ui;
  await open('en', 'count');
  const slots = () => Promise.all(fields.map(k => value('#' + k)));
  const verdict = () => text('.counterVerdict');
  assert.equal(await value('#countCase'), 'C006');
  assert.deepEqual(await slots(), ['1', '2', '31', '15']);
  assert.match(await text('.countOrigin'), /Conflict/);
  assert.equal(await text('#liveCount strong'), '15');
  assert.match(await verdict(), /Agrees/);
  const baseline = await download('count-data');
  assert.deepEqual(JSON.parse(baseline).summary, fixture('counting/summary.json'));
  await click('count-pick:C029');
  assert.deepEqual(await slots(), ['0', '2', '32', '16']);
  assert.match(await verdict(), /Agrees/);
  await loc('#written').fill('32');
  assert.equal(await text('#liveCount strong'), '16');
  assert.match(await verdict(), /Conflict/);
  await click('count-key');
  const evidence = JSON.parse(await text('#drawer pre'));
  assert.equal(evidence.model.written, 16);
  assert.equal(evidence.reference.written, 32);
  await dismiss();
  assert.deepEqual(await download('count-data'), baseline, 'An edit changed the study data');
  await click('count-reset');
  assert.equal(await value('#written'), '16');
  await click('count-pick:C026');
  await choose('#start', 1);
  await loc('#stop').fill('30');
  assert.equal(await text('#liveCount strong'), '29');
  await loc('#stop').fill('31');
  assert.equal(await text('#liveCount strong'), '30');
  for (const invalid of ['', '1', '10.5', '1000']) {
    await loc('#stop').fill(invalid);
    assert.match(await verdict(), /Unresolved/);
  }
  await click('count-pick:C030');
  await choose('#stride', 1);
  assert.match(await verdict(), /Conflict/);
  await choose('#stride', 2);
  assert.match(await verdict(), /Agrees/);
  await click('count-details');
  assert.equal(await page.locator('#drawer [data-act^="count-pick:"]').count(), 3);
  await dismiss();
  const shown = await displayedCases(page, true);
  const notes = fixture('counting/inputs.json');
  const capture = fixture('counting/capture/first.json').rows;
  assert.equal(shown.length, 72);
  for (const [i, row] of shown.entries()) {
    assert.equal(row.id, notes[i].id);
    assert.equal(row.note, notes[i].note);
    const slot = capture[i + notes.length], direct = capture[i];
    assert.deepEqual(row.replies, [slot.raw, direct.raw], row.id + ' captured text');
    const fieldsRead = JSON.parse(slot.raw);
    assert.deepEqual(row.values, fields.map(k => /^\d{1,3}$/.test(fieldsRead[k])
      ? String(Number(fieldsRead[k])) : ''), row.id + ' form');
  }
  await click('short-live');
  assert.match(await text('.requestline'), /T01/);
}

async function camera(ui) {
  const { page, action, loc, click, open, text, choose, value, download, upload, checkFile, dialog } = ui;
  await open('en', 'camera');
  const receipt = () => download('receipt-trace');
  const offset = async n => {
    await loc('#traceOffset').fill(String(n));
    await loc('#traceOffset').press('Tab');
  };
  const importTrace = async bytes => {
    await click('import-trace');
    await upload('picker', sample, bytes);
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await value('#traceFile'), 'local');
  };
  const short = JSON.parse(await receipt());
  assert.equal(short.risesOrFalls, 19);
  assert.deepEqual(short.review, ['short']);
  assert.deepEqual([short.cycles, short.elapsed, short.period, short.end], [null, null, null, null]);
  await click('preset:T02');
  const ten = await receipt(), data = JSON.parse(ten);
  assert.deepEqual([data.rows, data.cycles, data.start, data.end], [715, 10, 35, 400]);
  assert.equal(data.elapsed, 12.318836811);
  assert.equal(data.period, 1.231883681);
  assert.match(data.credit, /15569631/);
  assert.deepEqual(data.evidence[10].slice(0, 2), [400, 401]);
  await click('compare');
  assert.equal(await dialog.locator('tbody tr').count(), 16);
  await ui.dismiss();
  await click('figure');
  assert.equal(await dialog.locator('tbody tr').count(), 9);
  await ui.dismiss();
  await offset(4);
  assert.match(await text('.sourceTable'), /\b146\b[\s\S]*\b147\b/);
  await offset(1.5);
  assert.equal(await value('#traceOffset'), '4');
  await choose('#traceCount', 'all');
  await offset(19);
  assert.doesNotMatch(await text('.signalResult'), /NaN|undefined/);
  assert.equal(JSON.parse(await receipt()).period, null);

  const raw = fixture('data/briefs/run.json').rows;
  const expected = { T01: '20', T02: '10', T10: '10', T11: '10' };
  assert.equal(raw.length, 12);
  for (const { id, raw: reply } of raw) {
    await click('routes');
    await click('request:' + id);
    assert.equal(await value('#traceCount'), expected[id] || '', id);
    await click('routes');
    assert.equal(await text('#drawer pre'), reply, id);
    await ui.dismiss();
    if (!expected[id]) {
      await choose('#traceDirection', -1);
      assert.equal(await value('#traceCount'), '', id + ' needs a count after a direction change');
      assert.ok(await action('receipt-trace').isDisabled(), id);
      await choose('#traceCount', 10);
      assert.ok(await action('receipt-trace').isEnabled());
    } else if (id === 'T11') {
      const tail = JSON.parse(await receipt());
      assert.deepEqual([tail.rows, tail.risesOrFalls, tail.period], [1451, 0, null]);
    }
  }
  await click('preset:T02');
  await click('import-trace');
  const exported = await download('sample-raw');
  const decoded = new TextDecoder('utf-8', { fatal: true }).decode(read('camera/raw/' + sample));
  assert.equal(exported.toString('utf8'), decoded);
  assert.equal(hash(exported), data.decodedTextSha256);
  await ui.dismiss();
  await importTrace(exported);
  assert.deepEqual(JSON.parse(await receipt()), data, 'Original credit must survive a local round trip');
  await checkFile('verify-trace', 'ten.json', ten, true);

  // Reuse the exact filename and the first ten intervals, but remove the tail.
  await importTrace(Buffer.from(lines(exported).slice(0, 450).join('\n') + '\n'));
  await choose('#traceFile', 'local');
  const shortened = JSON.parse(await receipt());
  assert.equal(shortened.rows, 448);
  assert.equal(shortened.period, data.period);
  assert.equal(shortened.credit, 'local input');
  await checkFile('verify-trace', 'ten.json', ten, false);
  await choose('#traceFile', sample);
  assert.deepEqual(JSON.parse(await receipt()), data);
  assert.equal(await page.locator('#traceFile option').count(), 19);
  await click('preset:clock');
  const clock = JSON.parse(await receipt());
  assert.deepEqual([clock.rows, clock.cycles, clock.options.to], [1776, 43, 60]);
  assert.ok(Math.abs(clock.period - 1.367660) < 1e-6);
  await choose('#traceDirection', -1);
  assert.ok(Math.abs(JSON.parse(await receipt()).period - 1.367672) < 1e-6);

  // A valid receipt can document a reason to withhold the result.
  await importTrace(Buffer.from(['Time Angle omega x y', 's degrees degrees/s',
    '0.0000 -1.0000 0.0000','0.1000 1.0000 0.0000',
    '0.9000 -1.0000 0.0000','1.0000 1.0000 0.0000'].join('\n')));
  await choose('#traceCount', 'all');
  const flagged = await receipt();
  assert.deepEqual(JSON.parse(flagged).review, ['gap']);
  await upload('verify-trace', 'flagged.json', flagged);
  await dialog.locator('.notice.warn').waitFor();
  assert.match(await text('#dialogHeading'), /measurement withheld/i);
  assert.match(await text('#drawer .notice'), /Sampling gap/);
  assert.equal(JSON.parse(await text('#drawer pre')).period, null);
  await ui.dismiss();
}

async function mobile(ui) {
  const { page, loc, click, open, text, example, commit, download, dialog } = ui;
  await open('zh');
  async function fits(selector) {
    const ok = await loc(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
      document.documentElement.scrollWidth <= innerWidth + 1);
    assert.ok(ok, selector + ' overflows the viewport');
  }
  await fits('main');
  await example();
  await commit();
  await click('gaps');
  await fits('#drawer');
  assert.match(await text('#dialogHeading'), /补测单/);
  assert.deepEqual(lines(await download('repeat-csv:0')),
    [header, 'R001,450,,,', 'R002,750,,,', 'R003,850,,,']);
  // Inspect the printable DOM without sending a job to a real printer.
  const printed = await page.evaluate(() => {
    const original = window.print;
    let rows;
    window.print = () => {
      rows = [...document.querySelectorAll('#printSheet tbody tr')].map(tr =>
        [...tr.cells].map(cell => cell.textContent));
    };
    try { document.querySelector('[data-act="print-sheet"]').click(); }
    finally { window.print = original; }
    return rows;
  });
  assert.deepEqual(printed.map(row => row.join(',')), ['R001,450,,,', 'R002,750,,,', 'R003,850,,,']);
  await dialog.waitFor({ state: 'hidden' });
  await click('to:camera');
  await click('preset:T02');
  await loc('.jumpEnds [data-act="event:10"]').click();
  assert.match(await text('.sourceTable'), /\b400\b[\s\S]*\b401\b/);
  async function markerVisible() {
    return loc('.graphInset').evaluate(area => {
      const selected = area.querySelector('[data-act] path').getBoundingClientRect();
      const bounds = area.getBoundingClientRect();
      return selected.left >= bounds.left && selected.right <= bounds.right;
    });
  }
  assert.ok(await markerVisible(), 'The selected end crossing is outside the phone graph');
  await click('next-event');
  assert.ok(await markerVisible(), 'The next crossing scrolled out of view');
  await click('language');
  assert.equal(await loc('html').getAttribute('lang'), 'en');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('to:study');
  await fits('main');
  await click('to:count');
  await click('count-pick:C029');
  await loc('#written').fill('32');
  assert.match(await text('.counterVerdict'), /Conflict/);
  await fits('main');
  await click('to:notes');
  await click('gaps');
  await fits('#drawer');
  assert.match(await text('#dialogHeading'), /Repeat sheet/);
}

async function runCase(browser, test) {
  const phone = test === mobile;
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: 'reduce',
    isMobile: phone, hasTouch: phone,
    viewport: phone ? { width: 360, height: 740 } : { width: 1366, height: 800 }
  });
  const errors = [];
  try {
    const allowed = pathToFileURL(html).href;
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      url.search = url.hash = '';
      if (url.href === allowed || ['data:', 'blob:', 'about:'].includes(url.protocol)) {
        return route.continue();
      }
      errors.push('Blocked external request (' + url.protocol + ')');
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', ws => {
      errors.push('Blocked WebSocket');
      return ws.close();
    });
    context.on('page', page => {
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push(msg.text().split('\n')[0]);
      });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    await test(controls(page));
    assert.deepEqual(errors, [], test.name + ' browser errors: ' + errors.join(' | '));
  } finally {
    await context.close();
  }
}

async function main() {
  const start = performance.now();
  if (!fs.existsSync(html)) throw Error('Missing local HTML. Pass the built page as the first argument.');
  if (!fs.existsSync(path.join(root, 'field/example/Delivery.json'))) {
    throw Error('Missing repository fixtures. Pass the repository root as the second argument.');
  }
  const { chromium } = require('playwright');
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
      '--disable-default-apps', '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    console.log('Offline browser replay | Node ' + process.versions.node + ' | Chromium ' + browser.version());
    for (const test of [notebook, manual, studies, counts, camera, mobile]) {
      const t = performance.now();
      try {
        await runCase(browser, test);
        console.log('PASS ' + test.name + ' (' + ((performance.now() - t) / 1000).toFixed(1) + ' s)');
      } catch (error) {
        process.exitCode = 1;
        console.error('FAIL ' + test.name + ' | ' + error.message.slice(0, 650));
      }
    }
  } finally {
    await browser.close();
  }
  if (!process.exitCode) {
    console.log('PASS 6 groups | 333 review notes, 72 counting cases, 12 trace requests');
  }
  console.log('Elapsed ' + ((performance.now() - start) / 1000).toFixed(1) + ' s. Recorded inference only.');
}

main().catch(error => {
  console.error('FAIL | ' + error.message.split('\n')[0]);
  process.exitCode = 1;
});
