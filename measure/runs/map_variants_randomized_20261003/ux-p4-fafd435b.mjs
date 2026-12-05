// UX browser review for Phase 4 of map_variants_randomized_20261003.
// Serves nothing itself: expects http://127.0.0.1:5199 to serve the worktree root.
// Writes screenshots, aria snapshots, interaction records and a run summary under
// measure/runs/map_variants_randomized_20261003/ux-p4-fafd435b/.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:5199/docs/map-review.html';
const OUT = 'measure/runs/map_variants_randomized_20261003/ux-p4-fafd435b';
fs.mkdirSync(OUT, { recursive: true });

const SEEDED = [];
for (const slug of ['labyrinth', 'village', 'grove', 'cave', 'tavern'])
  for (const seed of [1, 2, 3]) SEEDED.push(`seeded-${slug}-${seed}`);

const summary = { base: BASE, viewports: {}, notes: [] };
const rec = (o, k, v) => {
  o[k] = v;
};

async function newPage(browser, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const log = { consoleMessages: [], consoleErrors: [], pageErrors: [], failedRequests: [], badResponses: [], requests: [] };
  page.on('console', (msg) => {
    log.consoleMessages.push(`${msg.type()}: ${msg.text()}`);
    if (msg.type() === 'error') log.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (e) => log.pageErrors.push(String(e)));
  page.on('requestfailed', (r) => log.failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.badResponses.push(`${r.status()} ${r.url()}`);
  });
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) log.requests.push(url);
  });
  return { context, page, net: log };
}

async function scrollSeededIntoView(page, id, shots, tag) {
  const card = page.locator('#grid .card').filter({ has: page.locator('h2', { hasText: new RegExp(`^${id}$`) }) });
  await card.first().scrollIntoViewIfNeeded();
  return card.first();
}

async function seededCards(page) {
  return page.evaluate(() => {
    const out = [];
    for (const card of document.querySelectorAll('#grid .card')) {
      const h2 = card.querySelector('h2');
      if (!h2 || !h2.textContent.startsWith('seeded-')) continue;
      const meta = card.querySelector('.meta');
      const imgs = [...card.querySelectorAll('img')].map((i) => ({
        src: i.getAttribute('src'),
        alt: i.getAttribute('alt'),
        key: i.getAttribute('src').split('/').pop(),
        complete: i.complete,
        naturalWidth: i.naturalWidth,
        naturalHeight: i.naturalHeight,
      }));
      const buttons = [...card.querySelectorAll('button')].map((b) => ({ text: b.textContent, cls: b.className }));
      out.push({
        id: h2.textContent,
        meta: meta ? meta.textContent : '',
        imgs,
        buttons,
        cls: card.className,
        notePlaceholder: card.querySelector('input.note')?.getAttribute('placeholder') ?? null,
      });
    }
    return out;
  });
}

async function waitImagesLoaded(page, card) {
  await card.evaluate(async (cardEl) => {
    const imgs = [...cardEl.querySelectorAll('img')];
    for (const img of imgs) {
      img.scrollIntoView({ block: 'center' });
      await new Promise((resolve) => {
        if (img.complete) return resolve();
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    }
  });
  return card.evaluate((cardEl) =>
    [...cardEl.querySelectorAll('img')].map((i) => ({
      src: i.getAttribute('src'),
      complete: i.complete,
      naturalWidth: i.naturalWidth,
      naturalHeight: i.naturalHeight,
    })),
  );
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return null;
    return { tag: a.tagName, id: a.id, cls: a.className, text: (a.textContent || '').slice(0, 40), placeholder: a.getAttribute('placeholder') };
  });
}

const browser = await chromium.launch();

// ---------------------------------------------------------------- desktop 1280x800
{
  const { context, page, net } = await newPage(browser, 1280, 800);
  const v = { viewport: '1280x800', checks: {} };
  summary.viewports['1280x800'] = v;

  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#grid .card');

  rec(v, 'countText', await page.locator('#count').textContent());
  rec(v, 'cardCount', await page.locator('#grid .card').count());
  rec(v, 'headersOverflow', await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  })));

  await page.screenshot({ path: `${OUT}/1280x800-top.png` });
  fs.writeFileSync(`${OUT}/1280x800-header.aria.yml`, await page.locator('header').ariaSnapshot());

  // Empty state: filter to Rejected before any decision.
  await page.selectOption('#filter', 'reject');
  rec(v, 'emptyState', {
    shownCount: await page.locator('#grid .card').count(),
    countText: (await page.locator('#count').textContent()).trim(),
    gridText: (await page.locator('#grid').textContent()).trim(),
  });
  await page.screenshot({ path: `${OUT}/1280x800-filter-rejected-empty.png` });
  await page.selectOption('#filter', 'all');

  // Seeded cards: text, images, geometry.
  const cards = await seededCards(page);
  rec(v, 'seededCards', cards.map((c) => ({ id: c.id, meta: c.meta, buttons: c.buttons, notePlaceholder: c.notePlaceholder })));

  // Load every seeded image and record HTTP status from the response log.
  const imageResults = [];
  for (const c of cards) {
    const card = await scrollSeededIntoView(page, c.id);
    const imgs = await waitImagesLoaded(page, card);
    imageResults.push({ id: c.id, imgs });
  }
  rec(v, 'seededImageLoad', imageResults);
  const statuses = [];
  for (const c of cards) {
    for (const img of c.imgs) {
      const url = new URL(img.src, BASE).href;
      const res = await context.request.get(url);
      statuses.push({ key: img.key, status: res.status(), contentLength: (await res.body()).length });
    }
  }
  rec(v, 'seededImageHttp', statuses);

  // Screenshot the first seeded card, then the tavern set (page bottom).
  let card = await scrollSeededIntoView(page, 'seeded-labyrinth-1');
  await page.screenshot({ path: `${OUT}/1280x800-seeded-labyrinth-1.png` });
  fs.writeFileSync(`${OUT}/1280x800-seeded-labyrinth-1.aria.yml`, await card.ariaSnapshot());
  card = await scrollSeededIntoView(page, 'seeded-tavern-3');
  await page.screenshot({ path: `${OUT}/1280x800-seeded-tavern-3.png` });

  // Keyboard reach of the header controls from the body.
  await page.evaluate(() => document.body.focus());
  const tabStops = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    tabStops.push(await activeInfo(page));
  }
  rec(v, 'tabStopsFromBody', tabStops);
  await page.screenshot({ path: `${OUT}/1280x800-tab-focus.png` });

  // Empty state again: the filter choice re-renders the same grid.
  await page.locator('#filter').focus();
  rec(v, 'filterFocused', await activeInfo(page));

  // Copy TSV by keyboard, with the real clipboard path and a spy fallback.
  await page.evaluate(() => {
    window.__copied = [];
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (t) => {
      window.__copied.push(t);
      return orig(t);
    };
  });
  await page.locator('#copy').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  let clipboardRead = null;
  try {
    clipboardRead = await page.evaluate(() => navigator.clipboard.readText());
  } catch (e) {
    clipboardRead = `readText failed: ${String(e).slice(0, 120)}`;
  }
  const copied = await page.evaluate(() => window.__copied);
  rec(v, 'copyTsv', {
    copiedLength: copied.length,
    copiedLines: copied.length ? copied[0].split('\n').length : 0,
    firstLine: copied.length ? copied[0].split('\n')[0] : null,
    lastLine: copied.length ? copied[0].split('\n').slice(-1)[0] : null,
    clipboardReadPrefix: typeof clipboardRead === 'string' ? clipboardRead.slice(0, 160) : null,
  });

  // Export JSON by keyboard.
  const exportWait = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('#export').focus();
  await page.keyboard.press('Enter');
  const exportDownload = await exportWait;
  const exportPath = path.join(OUT, 'download-export-map-review.json');
  await exportDownload.saveAs(exportPath);
  const exportRows = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  rec(v, 'exportJson', {
    suggestedFilename: exportDownload.suggestedFilename(),
    rows: exportRows.length,
    seededRows: exportRows.filter((r) => r.map.startsWith('seeded-')).length,
    sampleRow: exportRows.find((r) => r.map === 'seeded-cave-1'),
  });

  // Pointer path: Accept toggles on a seeded card.
  card = await scrollSeededIntoView(page, 'seeded-cave-1');
  await card.locator('button.a').click();
  rec(v, 'pointerAccept', {
    cls: await card.getAttribute('class'),
    countText: (await page.locator('#count').textContent()).trim(),
  });
  await page.screenshot({ path: `${OUT}/1280x800-accepted.png` });
  await card.locator('button.a').click();
  rec(v, 'pointerAcceptToggleOff', { cls: await card.getAttribute('class') });

  // Keyboard path: Accept on seeded-cave-1, then measure focus.
  await card.locator('button.a').focus();
  rec(v, 'focusBeforeDecision', await activeInfo(page));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const afterAcceptFocus = await activeInfo(page);
  rec(v, 'keyboardAccept', {
    cls: await card.getAttribute('class'),
    focusAfter: afterAcceptFocus,
    focusLost: afterAcceptFocus?.tag === 'BODY',
  });

  // Note by keyboard: type, Tab away, then reload and confirm persistence.
  card = await scrollSeededIntoView(page, 'seeded-cave-1');
  await card.locator('input.note').focus();
  await page.keyboard.type('cave 1 has a wide junction');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  rec(v, 'noteTyped', {
    stored: await page.evaluate(() => JSON.parse(localStorage.getItem('map-review-v1') || '{}')['seeded-cave-1'] || null),
  });

  // Pointer reject on seeded-cave-2: one download, second click is a no-op.
  card = await scrollSeededIntoView(page, 'seeded-cave-2');
  const rejectWait = page.waitForEvent('download', { timeout: 15000 });
  await card.locator('button.r').click();
  const rejectDownload = await rejectWait;
  const rejectPath = path.join(OUT, 'download-reject-cave-2.json');
  await rejectDownload.saveAs(rejectPath);
  const rejectBody = JSON.parse(fs.readFileSync(rejectPath, 'utf8'));
  let secondDownload = false;
  page.once('download', () => {
    secondDownload = true;
  });
  await card.locator('button.r').click();
  await page.waitForTimeout(1200);
  rec(v, 'pointerRejectSeed', {
    filename: rejectDownload.suggestedFilename(),
    body: rejectBody,
    cls: await card.getAttribute('class'),
    countText: (await page.locator('#count').textContent()).trim(),
    secondClickDownloaded: secondDownload,
    storedAfterSecondClick: await page.evaluate(() => JSON.parse(localStorage.getItem('map-review-v1') || '{}')['seeded-cave-2'] || null),
  });
  await page.screenshot({ path: `${OUT}/1280x800-seeded-cave-2-rejected.png` });

  // Keyboard reject on seeded-labyrinth-3.
  card = await scrollSeededIntoView(page, 'seeded-labyrinth-3');
  const kbRejectWait = page.waitForEvent('download', { timeout: 15000 });
  await card.locator('button.r').focus();
  await page.keyboard.press('Enter');
  const kbReject = await kbRejectWait;
  const kbRejectPath = path.join(OUT, 'download-reject-labyrinth-3.json');
  await kbReject.saveAs(kbRejectPath);
  rec(v, 'keyboardRejectSeed', {
    filename: kbReject.suggestedFilename(),
    body: JSON.parse(fs.readFileSync(kbRejectPath, 'utf8')),
    focusAfter: await activeInfo(page),
  });

  // Reload: stored marks and notes persist.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#grid .card');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('map-review-v1') || '{}'));
  rec(v, 'afterReload', {
    storedSeeded: Object.fromEntries(Object.entries(stored).filter(([k]) => k.startsWith('seeded-'))),
    countText: (await page.locator('#count').textContent()).trim(),
  });

  // Export after the decisions: the rows carry them.
  const exportWait2 = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('#export').focus();
  await page.keyboard.press('Enter');
  const exportDownload2 = await exportWait2;
  const exportPath2 = path.join(OUT, 'download-export-map-review-after.json');
  await exportDownload2.saveAs(exportPath2);
  const exportRows2 = JSON.parse(fs.readFileSync(exportPath2, 'utf8'));
  rec(v, 'exportJsonAfterDecisions', {
    rows: exportRows2.length,
    sampleCave1: exportRows2.find((r) => r.map === 'seeded-cave-1'),
    sampleCave2: exportRows2.find((r) => r.map === 'seeded-cave-2'),
    sampleLabyrinth3: exportRows2.find((r) => r.map === 'seeded-labyrinth-3'),
  });

  // Filter counts by keyboard.
  const filterCounts = {};
  for (const value of ['undecided', 'accept', 'reject', 'all']) {
    await page.selectOption('#filter', value);
    filterCounts[value] = { cards: await page.locator('#grid .card').count(), countText: (await page.locator('#count').textContent()).trim() };
  }
  await page.selectOption('#filter', 'reject');
  await page.screenshot({ path: `${OUT}/1280x800-filter-rejected-2.png` });
  await page.selectOption('#filter', 'all');
  rec(v, 'filterCounts', filterCounts);

  // Zoom overlay by pointer, and its keyboard reach.
  card = await scrollSeededIntoView(page, 'seeded-grove-1');
  const img = card.locator('img').first();
  await img.click();
  const zoomOpened = {
    display: await page.evaluate(() => getComputedStyle(document.getElementById('zoom')).display),
    src: await page.evaluate(() => document.querySelector('#zoom img').getAttribute('src')),
    activeElement: await activeInfo(page),
  };
  await page.screenshot({ path: `${OUT}/1280x800-zoom-open.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const afterEscape = await page.evaluate(() => getComputedStyle(document.getElementById('zoom')).display);
  await page.mouse.click(20, 780);
  await page.waitForTimeout(250);
  const afterClick = await page.evaluate(() => getComputedStyle(document.getElementById('zoom')).display);
  await page.screenshot({ path: `${OUT}/1280x800-zoom-closed.png` });
  rec(v, 'zoom', { zoomOpened, displayAfterEscape: afterEscape, displayAfterClick: afterClick });

  // Images are not tabbable: count focusable nodes inside the seeded card.
  card = await scrollSeededIntoView(page, 'seeded-grove-1');
  rec(v, 'seededCardFocusables', await card.evaluate((el) =>
    [...el.querySelectorAll('button, input, select, a[href], [tabindex]')].map((n) => n.tagName + (n.className ? '.' + n.className : '')),
  ));

  rec(v, 'network', {
    requestCount: net.requests.length,
    nonLocalRequests: [...new Set(net.requests.filter((u) => !u.startsWith('http://127.0.0.1:5199/')))],
    uniquePaths: [...new Set(net.requests.filter((u) => u.startsWith('http://127.0.0.1:5199/')).map((u) => u.replace('http://127.0.0.1:5199', '')))].length,
    consoleErrors: net.consoleErrors,
    pageErrors: net.pageErrors,
    failedRequests: net.failedRequests,
    badResponses: net.badResponses,
  });

  fs.writeFileSync(`${OUT}/1280x800-interaction.json`, JSON.stringify({ viewport: '1280x800', checks: v.checks, ...v }, null, 2));
  await context.close();
}

// ---------------------------------------------------------------- mobile 390x844
{
  const { context, page, net } = await newPage(browser, 390, 844);
  const v = { viewport: '390x844', checks: {} };
  summary.viewports['390x844'] = v;

  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#grid .card');

  rec(v, 'countText', (await page.locator('#count').textContent()).trim());
  rec(v, 'cardCount', await page.locator('#grid .card').count());
  rec(v, 'scrollGeometry', await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyScrollWidth: document.body.scrollWidth,
  })));
  rec(v, 'headerRect', await page.evaluate(() => {
    const h = document.querySelector('header').getBoundingClientRect();
    return { top: h.top, height: h.height, width: h.width };
  }));
  rec(v, 'headerControls', await page.evaluate(() =>
    ['#filter', '#export', '#copy'].map((sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return { sel, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), width: Math.round(r.width), inViewport: r.left >= 0 && r.right <= window.innerWidth };
    }),
  ));
  await page.screenshot({ path: `${OUT}/390x844-top.png` });

  // Cards and their images at the narrow width.
  await page.selectOption('#filter', 'reject');
  rec(v, 'emptyState', {
    cards: await page.locator('#grid .card').count(),
    countText: (await page.locator('#count').textContent()).trim(),
    gridText: (await page.locator('#grid').textContent()).trim(),
  });
  await page.selectOption('#filter', 'all');

  const cards = await seededCards(page);
  rec(v, 'seededIds', cards.map((c) => c.id));
  const imageResults = [];
  for (const c of cards) {
    const card = await scrollSeededIntoView(page, c.id);
    imageResults.push({ id: c.id, imgs: await waitImagesLoaded(page, card) });
  }
  rec(v, 'seededImageLoad', imageResults);

  let card = await scrollSeededIntoView(page, 'seeded-labyrinth-1');
  await page.screenshot({ path: `${OUT}/390x844-seeded-labyrinth-1.png` });
  fs.writeFileSync(`${OUT}/390x844-seeded-labyrinth-1.aria.yml`, await card.ariaSnapshot());
  rec(v, 'seededCardBox', await card.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const row = el.querySelector('.row').getBoundingClientRect();
    const imgs = el.querySelector('.imgs').getBoundingClientRect();
    return {
      card: { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) },
      row: { left: Math.round(row.left), right: Math.round(row.right), width: Math.round(row.width), height: Math.round(row.height) },
      imgs: { width: Math.round(imgs.width), height: Math.round(imgs.height) },
    };
  }));

  card = await scrollSeededIntoView(page, 'seeded-tavern-3');
  await page.screenshot({ path: `${OUT}/390x844-seeded-tavern-3.png` });
  fs.writeFileSync(`${OUT}/390x844-header.aria.yml`, await page.locator('header').ariaSnapshot());

  // Keyboard: reach the header controls and a seeded card action.
  await page.evaluate(() => document.body.focus());
  const tabStops = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    tabStops.push(await activeInfo(page));
  }
  rec(v, 'tabStopsFromBody', tabStops);

  card = await scrollSeededIntoView(page, 'seeded-village-2');
  await card.locator('button.a').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  rec(v, 'keyboardAccept', {
    cls: await card.getAttribute('class'),
    focusAfter: await activeInfo(page),
    countText: (await page.locator('#count').textContent()).trim(),
  });
  await page.screenshot({ path: `${OUT}/390x844-accepted.png` });

  card = await scrollSeededIntoView(page, 'seeded-grove-2');
  const rejectWait = page.waitForEvent('download', { timeout: 15000 });
  await card.locator('button.r').click();
  const d = await rejectWait;
  const p = path.join(OUT, 'download-reject-grove-2.json');
  await d.saveAs(p);
  let secondDownload = false;
  page.once('download', () => {
    secondDownload = true;
  });
  await card.locator('button.r').click();
  await page.waitForTimeout(1000);
  rec(v, 'pointerRejectSeed', {
    filename: d.suggestedFilename(),
    body: JSON.parse(fs.readFileSync(p, 'utf8')),
    secondClickDownloaded: secondDownload,
  });
  await page.screenshot({ path: `${OUT}/390x844-seeded-grove-2-rejected.png` });

  rec(v, 'network', {
    requestCount: net.requests.length,
    nonLocalRequests: [...new Set(net.requests.filter((u) => !u.startsWith('http://127.0.0.1:5199/')))],
    consoleErrors: net.consoleErrors,
    pageErrors: net.pageErrors,
    failedRequests: net.failedRequests,
    badResponses: net.badResponses,
  });

  fs.writeFileSync(`${OUT}/390x844-interaction.json`, JSON.stringify({ viewport: '390x844', ...v }, null, 2));
  await context.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/run-summary.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
