const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    page.on('pageerror', (e) => console.error('PAGE ERROR', e));
    await page.goto(
      pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href + '?classic=1',
    );
    await waitSave(page);
    if (await page.locator('[data-act="skip-tutorial"]').count())
      await page.locator('[data-act="skip-tutorial"]').click();
    page.setDefaultTimeout(10000);
    const snap = async (name) => {
      await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
      await page.screenshot({ path: path.join(__dirname, 'shots', name + '.png'), fullPage: true });
    };
    const click = async (name) => {
      await page.locator(`[data-act="${name}"]`).first().click();
      await waitSave(page);
    };
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
    await snap('lobby');
    await click('seat:0');
    await snap('buy');
    await click('start');
    await snap('hand');
    await page.reload();
    await waitSave(page);
    if (await page.locator('[data-act="skip-tutorial"]').count())
      await page.locator('[data-act="skip-tutorial"]').click();
    await snap('refresh');
    async function play() {
      let n = 0;
      while (!(await state()).match.settled && n++ < 30) {
        await page.locator('.actions button').first().click();
        await waitSave(page);
      }
      await click('advance');
    }
    await play();
    await snap('second');
    for (const k of ['jobs', 'shop', 'journal', 'bonds']) {
      await click(k);
      await snap(k);
      await click('close');
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await snap('mobile');
    await click('seat:0');
    await snap('mobile-buy');
    await click('game:tx');
    await click('start');
    await snap('mobile-play');
    await play();
    await snap('mobile-talk');
    console.log((await state()).story);
  } finally {
    await browser.close();
  }
})();
