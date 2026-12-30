// The two design pages provide these bindings inside Playwright's page.evaluate callbacks.
/* global s:writable, visit:writable, selected:writable, loadCase, fresh, prepare, draw,
   routes, keys, plan, el, play, changeView, tricks, pass, rollGain, showPortrait, $ */
// Run from the repository root with Chrome and Playwright. No real browser profile is used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { readFileSync } = require('node:fs');
const root = resolve(__dirname, '../docs/design');
const local = resolve(root, '天堂赌场·五案与选名.html');
const start = process.argv[2] || pathToFileURL(local).href;

async function inspect(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 820 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto(start);
  if (start.startsWith('https:')) {
    assert.equal(response.status(), 200);
    assert.deepEqual(await response.body(), readFileSync(local));
  }
  const fit = async () =>
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const open = async (id) => {
    await page.click(`#home [href="#${id}"]`);
    await page.waitForSelector(`#${id}:visible`);
    await fit();
  };
  const back = async (id) => {
    await page.locator(`#${id} [href="#home"]`).first().click();
    await page.waitForSelector('#home:visible');
  };
  assert.equal(await page.locator('#home a:visible').count(), 6);
  await fit();
  for (const [id, selector, size] of [
    ['stories', '.item', 5],
    ['moves', '.lesson', 9],
    ['people', '.quest', 8],
    ['castbook', '#majors details', 10],
    ['night', '#scenario option', 5],
  ]) {
    await open(id);
    assert.equal(await page.locator(selector).count(), size);
    await back(id);
  }
  await open('stories');
  for (let n = 1; n <= 5; n++) {
    await page.click(`#list [href="#route${n}"]`);
    await page.waitForSelector('#reader:visible');
    assert.equal(await page.locator('.chapter').count(), 7);
    await page.locator('.chapter').evaluateAll((items) =>
      items.forEach((item) => {
        item.open = true;
      }),
    );
    const body = await page.innerText('#reader');
    assert.doesNotMatch(body, /undefined|\{.\}|\*\*/);
    await fit();
    await page.click('#reader nav a:first-child');
  }
  await back('stories');
  await open('night');
  await page.click('#go');
  await page.waitForSelector('#outcome b');
  await page.reload();
  assert.equal(await page.evaluate(() => s.turn), 1);
  await page.evaluate(async () => {
    const check = (ok, label) => {
      if (!ok) throw Error(label);
    };
    for (let n = 0; n < 5; n++) {
      loadCase(n);
      s = fresh();
      prepare();
      draw();
      const parts = routes[n][3];
      check(!/生父|生母|戏法师|女皇/.test(JSON.stringify(parts.slice(0, 3))), 'early reveal');
      check(parts[2][2].includes(keys[n][1]), 'missing clue');
      for (let j = 0; j < 15; j++) {
        if (s.energy < plan().cost) el('sleep').click();
        await play();
        if (j === 8) check(s.phase === 3 && s.met[8] === 3, 'third clue');
        if (s.phase >= 4) check(s.met[8] >= 4, 'early fourth meeting');
      }
      check(s.phase === 5, 'missing ending');
    }
    for (let i = 0; i < 8; i++)
      for (const choice of [0, 1]) {
        s = fresh();
        prepare();
        for (let j = 0; j < 3; j++) {
          visit = i;
          selected = choice;
          draw();
          check(visit === i && selected === choice, 'quest selection changed on redraw');
          await play();
        }
        check(s.endings[i] === choice && s.energy === 5, 'quest result');
      }
    for (let i = 0; i < 9; i++) {
      s = fresh();
      prepare();
      changeView('hand', i);
      selected = tricks[i][6];
      await play();
      check(s.seen[i] && s.cash === 60 && s.energy === 10, 'lesson');
      el('acquire').click();
      await play();
      check(s.levels[i] === 1 && [43, 53].includes(s.cash) && s.energy === 9, 'paid hand');
    }
    check(!pass(1, 8, 20) && pass(16, 20, 0), 'natural rolls');
    check(rollGain(7, 0) === 5 && rollGain(8, 3) === 10 && rollGain(10, 6) === 15, 'favour');
  });
  await back('night');
  const [art] = await Promise.all([
    page.waitForNavigation(),
    page.click('#home [href="art.html"]'),
  ]);
  if (start.startsWith('https:')) {
    assert.equal(art.status(), 200);
    assert.deepEqual(await art.body(), readFileSync(resolve(root, 'art.html')));
  }
  await page.waitForSelector('article');
  await page.click('[data-mode="3"]');
  assert.equal(await page.locator('article').count(), 50);
  await page.evaluate(async () => {
    for (let id = 0; id < 50; id++) {
      showPortrait(id);
      await $('portrait').decode();
      const current = $('portrait').src;
      $('compare').click();
      await $('portrait').decode();
      if ($('portrait').src === current) throw Error('missing original ' + id);
    }
    $('big').close();
  });
  await fit();
  await page.click('#return');
  await page.waitForSelector('#home:visible');
  assert.deepEqual(errors, []);
  await context.close();
  console.log(
    `${width}: home, 35 chapters, 5 routes, 16 outcomes, 9 lessons, D16, 100 portraits OK`,
  );
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [360, 1366]) await inspect(browser, width);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
