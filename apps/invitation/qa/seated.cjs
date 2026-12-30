const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const errors = [];
    for (const [tag, f] of [
      ['source', '../index.html'],
      ['packed', '../dist/index.html'],
    ]) {
      const p = await b.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      });
      p.setDefaultTimeout(5000);
      p.on('pageerror', (e) => {
        errors.push(e);
        console.error(e);
      });
      await p.addInitScript(() => localStorage.setItem('invitation.seated-art.1', '15'));
      await p.goto(pathToFileURL(path.resolve(__dirname, f)).href + '?classic=1');
      await waitSave(p);
      if (await p.locator('[data-act="skip-tutorial"]').count())
        await p.locator('[data-act="skip-tutorial"]').click();
      const snap = async (n) => {
        await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
        await p.screenshot({ path: path.resolve(__dirname, `shots/${tag}-${n}.png`) });
      };
      const click = async (a) => p.locator(`[data-act="${a}"]`).first().click();
      const url = (sel) => p.locator(sel).first().getAttribute('src');
      await snap('lobby');
      const a = await url('.seat .person');
      assert.match(a, /#f[01]h[01]w[012]s[012]j[01]a[01]$/);
      console.log(tag, a.slice(-14));
      await p.evaluate(() => {
        const s = Game.init();
        s.met = ['邱工', '陆小满', '许算盘'];
        localStorage.setItem('invitation.pve.1', JSON.stringify(s));
      });
      await p.reload();
      await waitSave(p);
      if (await p.locator('[data-act="skip-tutorial"]').count())
        await p.locator('[data-act="skip-tutorial"]').click();
      await click('bonds');
      await snap('album');
      const images = await p
        .locator('#panel img')
        .evaluateAll((imgs) => imgs.map((i) => i.getAttribute('src').slice(-13)));
      console.log('album', images);
      assert(images.includes(a.slice(-13)));
      await click('close');
      await click('seat:0');
      await snap('buy');
      assert.equal(await url('.actor img'), a);
      await click('start');
      await snap('play');
      assert.equal(await url('.dealer img'), a);
      await p.reload();
      await waitSave(p);
      if (await p.locator('[data-act="skip-tutorial"]').count())
        await p.locator('[data-act="skip-tutorial"]').click();
      assert.equal(await url('.dealer img'), a);
      await p.setViewportSize({ width: 390, height: 844 });
      await snap('mobile-hand');
      await p.evaluate(() => window.Save.clear(localStorage));
      await p.reload();
      await waitSave(p);
      if (await p.locator('[data-act="skip-tutorial"]').count())
        await p.locator('[data-act="skip-tutorial"]').click();
      await snap('mobile');
      await click('seat:1');
      await snap('mobile-buy');
      await click('close');
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.evaluate(() => {
        let s = Game.init();
        s.hall = '天幕';
        s.story.unlocked = true;
        localStorage.setItem('invitation.pve.1', JSON.stringify(s));
      });
      await p.reload();
      await waitSave(p);
      if (await p.locator('[data-act="skip-tutorial"]').count())
        await p.locator('[data-act="skip-tutorial"]').click();
      await snap('sky');
      await p.close();
    }
    assert.deepEqual(errors, []);
    console.log('OK: source + offline, lobby, album, buy-in, play, refresh, mobile, sky');
  } finally {
    await b.close();
  }
})();
