const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' }),
      errors = [];
    page.on('pageerror', (e) => errors.push(e));
    page.setDefaultTimeout(10000);
    const url = pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href + '?classic=1';
    const click = async (name) => {
      await page.locator(`[data-act="${name}"]`).first().click();
      await waitSave(page);
    };
    for (const [width, height] of [
      [1280, 720],
      [2560, 1080],
      [1024, 768],
      [820, 1180],
      [390, 844],
      [360, 640],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(url);
      await waitSave(page);
      await page.evaluate(() => window.Save.clear(localStorage));
      await page.reload();
      await waitSave(page);
      if (await page.locator('[data-act="skip-tutorial"]').count())
        await page.locator('[data-act="skip-tutorial"]').click();
      const seats = () => page.locator('.art').count();
      const count = await seats();
      assert.ok([2, 4].includes(count));
      if (count === 2) await click('next');
      await page
        .locator('.art')
        .nth(count === 2 ? 0 : 2)
        .click();
      await click('start');
      for (let i = 0; i < 9; i++) {
        const hs = await page.evaluate(() => ({
          height: innerHeight,
          screen: document.documentElement.scrollHeight,
          actions: [...document.querySelectorAll('.actions button')].map((x) => [
            x.dataset.act,
            x.getBoundingClientRect().bottom,
          ]),
          cards: [...document.querySelectorAll('.poker')].length,
        }));
        if (hs.actions.some(([, bottom]) => bottom > hs.height + 1))
          throw Error(JSON.stringify(hs));
        if (hs.actions.some(([id]) => id === 'advance')) break;
        const a =
          hs.actions.find(([id]) => ['act:check', 'act:call'].includes(id)) || hs.actions[0];
        await click(a[0]);
      }
      console.log(width, height, 'ok');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
