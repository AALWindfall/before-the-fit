// Optional offline Chromium test. Supply Playwright outside the locked project.
// It demonstrates three simulated choices and writes only to a new directory.
const { chromium } = require('playwright');
const { resolve, join } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
async function main() {
  if (process.argv.length !== 3) throw Error('Usage: node workshop.cjs NEW_DIRECTORY');
  const folder = resolve(process.argv[2]);
  fs.mkdirSync(folder);
  const file = (name) => join(folder, name);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true,
    args: ['--disable-background-networking', '--no-first-run'],
  });
  try {
    const context = await browser.newContext({
      offline: true,
      locale: 'en-US',
      acceptDownloads: true,
      viewport: { width: 1380, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage(),
      errors = [],
      requests = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.message));
    context.on('request', (r) => {
      if (!/^(file:|blob:|data:)/.test(r.url())) requests.push(r.url());
    });
    const action = (name, id) =>
      page
        .locator('[data-action="' + name + '"]' + (id ? '[data-value="' + id + '"]' : ''))
        .first()
        .click();
    const tab = async (name) => {
      await page.locator('nav a[href="#' + name + '"]').click();
      await page.locator('nav a[aria-current=page][href="#' + name + '"]').waitFor();
    };
    const download = async (name, expected) => {
      const d = page.waitForEvent('download');
      await action(name);
      const blob = await d;
      assert.equal(blob.suggestedFilename(), expected);
      await blob.saveAs(file(expected));
    };
    const snap = async (name) => {
      await page.mouse.move(0, 0);
      await page.screenshot({ path: file(name + '.png'), fullPage: true });
    };
    await page.goto(pathToFileURL(join(__dirname, 'Review.html')).href);
    await tab('checks');
    assert.match(await page.innerText('.cues'), /擦着的是夹子/);
    assert.deepEqual(await page.locator('.answerRow .tag').allTextContents(), Array(3).fill('No flag'));
    await snap('08-clamp');
    await action('caseStudy', 'P10');
    assert.match(await page.locator('.answerRow').first().innerText(), /Flagged/);
    await page.locator('.answerRow summary').first().click();
    assert.match(await page.innerText('.answerRow details[open] pre'), /flag/);
    await snap('09-crossbar');
    await action('caseStudy', 'P17');
    assert.match(await page.innerText('.outcome'), /Missed problem/);
    await snap('10-late');
    await action('tryBlind');
    await page.locator('#blindTrial').waitFor();
    assert.equal(await page.inputValue('#blindTrial'), 'P17');
    assert.doesNotMatch(await page.innerText('.noHint'), /incident|Missed problem|First pass · Include|clear/);
    await snap('11-paper');
    await action('blindHold');
    assert.match(await page.innerText('.readBack'), /Key incident/);
    for (const id of ['P19', 'P25']) {
      await page.selectOption('#blindTrial', id);
      await action('blindUse');
      assert.match(await page.innerText('.readBack'), /Key clear/);
    }
    await download('checkedBook', 'Checked.xlsx');
    await download('save', 'pair-decisions.json');
    const saved = JSON.parse(fs.readFileSync(file('pair-decisions.json')));
    assert.deepEqual(saved.decisions, { P17: 'hold', P19: 'use', P25: 'use' });
    assert.equal(saved.working.count, 24);
    assert.equal(saved.checked.count, 2);
    assert.equal(saved.checked.g, null);
    await download('book', 'Pairs.xlsx');
    await tab('review');
    await download('updated', 'Working.xlsx');
    await tab('plan');
    const cells = await page.locator('.compareFit tbody tr').evaluateAll((list) =>
      list.map((r) =>
        Array.from(r.cells)
          .slice(1)
          .map((c) => c.textContent)
      )
    );
    assert.deepEqual(cells, [
      ['27', '0', '9.71495'],
      ['23', '2', '9.71495'],
      ['24', '0', '9.71495'],
    ]);
    await snap('12-fit');
    await action('checked');
    assert.match(await page.innerText('.math'), /three/);
    await page.selectOption('#activeBook', 'primary');
    await page.locator('#restore').setInputFiles(file('pair-decisions.json'));
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('Wrong'));
    await page.reload();
    await page.selectOption('#activeBook', 'pairs');
    await page.locator('#restore').setInputFiles(file('pair-decisions.json'));
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('loaded'));
    await action('checked');
    assert.match(await page.innerText('.math'), /three/);
    await action('language');
    await page.setViewportSize({ width: 360, height: 820 });
    for (const name of ['bench', 'checks', 'plan', 'review', 'delivery', 'results', 'notes']) {
      await tab(name);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log(
      'PASS: three interventions, three workbook views, saved review, 360px and no external requests.'
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
