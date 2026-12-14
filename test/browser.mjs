import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buffer } from 'node:stream/consumers';
import { pathToFileURL } from 'node:url';

const { PLAYWRIGHT_MODULE, CHROME_EXECUTABLE } = process.env;
const { chromium } = await import(PLAYWRIGHT_MODULE ? pathToFileURL(PLAYWRIGHT_MODULE).href : 'playwright');

// Run from a subdirectory like GitHub Pages. Fulfill only the site's own files.
const site = 'http://127.0.0.1/isa-client-core/';
const files = new Map();
const architecture = site + 'architecture/';
const architectureFiles = [
  'index.html', 'architecture.js', 'architecture.css', 'pillar-focus.js',
  'pillar-focus.css', 'viewer.js', 'viewer.css', 'catalog.js'
];
for (const name of [
  'index.html', 'layout.css', 'map.css', 'core.js', 'example.js', 'download.js',
  ...architectureFiles.map(name => 'architecture/' + name)
]) {
  const body = await readFile(new URL('../' + name, import.meta.url));
  const contentType = { html: 'text/html', css: 'text/css', js: 'text/javascript' }[name.split('.').pop()];
  files.set(site + name, { body, contentType: contentType + '; charset=utf-8' });
}
files.set(site, files.get(site + 'index.html'));
files.set(architecture, files.get(architecture + 'index.html'));
files.set(site + 'host.html', {
  contentType: 'text/html',
  body: '<!doctype html><link rel="stylesheet" href="./map.css"><main></main><aside dir="rtl"></aside>'
});

async function isolate(context, errors) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === 'http://127.0.0.1/favicon.ico') return route.fulfill({ status: 204 });
    url.search = '';
    url.hash = '';
    const file = files.get(url.href);
    if (file && route.request().method() === 'GET') return route.fulfill(file);
    errors.push('unexpected request');
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket('**/*', socket => {
    errors.push('unexpected WebSocket');
    return socket.close();
  });
  context.on('requestfailed', () => errors.push('failed request'));
  context.on('response', res => { if (!res.ok()) errors.push('HTTP ' + res.status()); });
  context.on('weberror', () => errors.push('uncaught exception'));
  context.on('console', msg => { if (msg.type() === 'error') errors.push('console error'); });
}

async function checkImport(page) {
  await page.goto(site + 'host.html');
  const fixture = await page.evaluateHandle(async () => {
    const { createMap } = await import('./core.js');
    const host = document.querySelector('main');
    const changes = [];
    const steps = [{ id: 'one', label: 'Start' }, { id: 'two', label: 'End', description: 'Done' }];
    const map = createMap(host, { steps, onChange: step => changes.push(step?.id ?? null) });
    const other = createMap(document.querySelector('aside'), { steps });
    map.select('two');
    return { host, map, other, changes };
  });
  // An independent, right-to-left instance uses the built-in description.
  const controls = page.locator('aside button[data-step]');
  const note = page.locator('aside .isa-map__description');
  await controls.first().press('ArrowLeft');
  assert(await controls.last().evaluate(el => el === document.activeElement));
  await page.keyboard.press('Enter');
  await note.waitFor();
  assert.equal(await note.innerText(), 'Done');
  await page.keyboard.press('Escape');
  await note.waitFor({ state: 'hidden' });
  const result = await fixture.evaluate(({ host, map, other, changes }) => {
    const count = host.querySelectorAll('button[data-step]').length;
    const selected = map.selectedId;
    map.reset();
    const reset = map.selectedId;
    map.destroy();
    other.destroy();
    return { count, selected, reset, changes, empty: !host.hasChildNodes() };
  });
  await fixture.dispose();
  assert.equal(await controls.count(), 0);
  assert.deepEqual(result, { count: 2, selected: 'two', reset: null, changes: ['two', null], empty: true });
}

async function checkDownload(page, activate) {
  const [file] = await Promise.all([page.waitForEvent('download'), activate(page.locator('#download'))]);
  assert.equal(await file.failure(), null);
  const png = await buffer(await file.createReadStream());
  await file.delete();
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert(png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0);
}

async function checkExample(page, mobile) {
  const activate = control => mobile ? control.tap() : control.click();
  const steps = page.locator('#map button[data-step]');
  const detail = page.locator('#detail');
  const title = page.locator('#detail-title');
  const scenario = page.locator('#scenario');
  const fits = async () => assert(await page.evaluate(() =>
    Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) <= innerWidth + 1
  ), 'Page exceeds viewport width');

  await page.goto(site + '#order');
  await page.locator('[data-map-ready]').first().waitFor({ state: 'attached' });
  assert.equal(await steps.count(), 6);
  await fits();
  const language = page.locator('#language');
  const original = await page.locator('html').getAttribute('lang');
  await activate(language);
  assert.notEqual(await page.locator('html').getAttribute('lang'), original);
  assert((await language.getAttribute('aria-label')).startsWith(await language.innerText()));
  await activate(language);
  assert.equal(await page.locator('html').getAttribute('lang'), original);
  const first = steps.first();
  if (mobile) {
    await first.tap();
  } else {
    await first.press('ArrowRight');
    assert(await steps.nth(1).evaluate(el => el === document.activeElement));
    await page.keyboard.press('Home');
    assert(await first.evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
  }
  await detail.waitFor();
  assert.equal(await first.getAttribute('aria-expanded'), 'true');
  await fits();
  await activate(page.locator('#back'));
  await detail.waitFor({ state: 'hidden' });
  assert.equal(await first.getAttribute('aria-expanded'), 'false');
  assert(await first.evaluate(el => el === document.activeElement), 'Back should restore focus');

  await first.press('Space');
  await detail.waitFor();
  const before = await title.innerText();
  assert(before.trim());
  await activate(page.locator('#next'));
  assert.notEqual(await title.innerText(), before);
  assert.equal(await steps.nth(1).getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'hidden' });
  assert.equal(await steps.nth(1).getAttribute('aria-expanded'), 'false');
  assert(await steps.nth(1).evaluate(el => el === document.activeElement), 'Escape should restore focus');

  const labels = await steps.allTextContents();
  assert.equal(await scenario.locator('option').count(), 2);
  await scenario.selectOption({ index: 1 - await scenario.evaluate(el => el.selectedIndex) });
  assert.equal(await steps.count(), 6);
  assert.notDeepEqual(await steps.allTextContents(), labels);
  await fits();
  await checkDownload(page, activate);
}

async function checkArchitecture(page, mobile) {
  const activate = control => mobile ? control.tap() : control.click();
  const board = page.locator('#architectureBoard');
  const tab = stage => page.locator(`.stage-tab[data-stage="${stage}"]`);
  const zoom = board.locator('.presentation-focus-hitarea[data-presentation-focus="integration"]');
  const product = board.locator('.product-tile[data-product]:visible').first();
  const sheet = page.locator('dialog#sheet');

  async function settled(stage, expanded = null) {
    await page.waitForFunction(({ stage, expanded }) => {
      const map = document.querySelector('#architectureBoard');
      if (map?.dataset.stage !== stage || map.classList.contains('is-transitioning') ||
          !window.PillarFocus || window.PillarFocus.moving) return false;
      if (expanded === null) return true;
      const button = map.querySelector('.presentation-focus-hitarea[data-presentation-focus="integration"]');
      return button?.getAttribute('aria-expanded') === String(expanded);
    }, { stage, expanded });
    assert(await page.evaluate(() =>
      Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) <= innerWidth + 1
    ), `Document overflows the viewport in ${stage}`);
  }

  async function checkStage(stage) {
    await settled(stage);
    assert.equal(await tab(stage).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.stage-tab[data-stage][aria-pressed="true"]').count(), 1);
    assert.equal(await board.locator('#pillarGrid > .pillar').count(), 6);
    assert.equal(await board.locator('#crossGrid [data-zoom-node]').count(), 2);
    if (stage === 'capabilities') await board.locator('.capability-item:visible').first().waitFor();
    if (stage === 'products') await product.waitFor();
  }

  await page.goto(site + '?lang=es');
  await page.waitForURL(architecture + '?lang=es#products');
  await checkStage('products');
  await activate(tab('areas'));
  await checkStage('areas');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  const band = board.locator('button[data-group="0"]');
  await activate(band);
  await sheet.waitFor({ state: 'visible' });
  await activate(sheet.locator('.product-tile').first());
  await sheet.locator('#info p').waitFor();
  await activate(sheet.locator('#return'));
  assert.equal(await sheet.locator('.product-tile').count(), 9);
  await activate(sheet.locator('#close'));
  await sheet.waitFor({ state: 'hidden' });

  for (const stage of ['capabilities', 'products']) {
    await activate(tab(stage));
    await checkStage(stage);
  }

  await activate(product);
  await sheet.waitFor({ state: 'visible' });
  assert(await sheet.evaluate(dialog => dialog.open));
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  await settled('products', false);

  await activate(zoom);
  await settled('products', true);
  assert.equal(await page.evaluate(() => window.PillarFocus.selected), 'integration');
  await activate(board.locator('.pillar-integration .product-tile').first());
  await sheet.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  await settled('products', true);
  await page.keyboard.press('Escape');
  await settled('products', false);
  assert.equal(await page.evaluate(() => window.PillarFocus.selected), '');
  assert(await zoom.evaluate(button => button === document.activeElement), 'Escape should refocus the zoom control');
  await activate(tab('areas'));
  await checkStage('areas');

  // Load each fragment in a new document, independent of in-page tab changes.
  for (const stage of ['capabilities', 'products']) {
    await page.goto('about:blank');
    await page.goto(architecture + '?lang=es#' + stage);
    await checkStage(stage);
  }
}

const browser = await chromium.launch({
  headless: true, ...(CHROME_EXECUTABLE ? { executablePath: CHROME_EXECUTABLE } : { channel: 'chrome' })
});
try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const context = await browser.newContext({
      viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
      reducedMotion: mobile ? 'reduce' : 'no-preference', serviceWorkers: 'block', acceptDownloads: true
    });
    const errors = [];
    try {
      await isolate(context, errors);
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await checkExample(page, mobile);
      await checkImport(page);
      assert.deepEqual(errors, []);
      console.log('PASS Chrome', viewport.width, '×', viewport.height, 'example and module');
      await page.close();
      const viewer = await context.newPage();
      viewer.setDefaultTimeout(8000);
      await checkArchitecture(viewer, mobile);
      assert.deepEqual(errors, []);
      console.log('PASS Chrome', viewport.width, '×', viewport.height, 'architecture viewer');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
