'use strict';
const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const p = await b.newPage({
      viewport: { width: 360, height: 640 },
      reducedMotion: 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err));
    const act = (id) => p.locator(`[data-act="${id}"]`).first();
    const snap = (name) =>
      p.screenshot({ path: path.join(__dirname, 'shots', `motion-${name}.png`) });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href + '?classic=1');
    await act('skip-intro').waitFor();
    const start = Date.now();
    await snap('intro');
    await act('skip-tutorial').waitFor({ timeout: 16000 });
    const ms = Date.now() - start;
    assert.ok(ms > 10000 && ms < 15500, `intro ${ms} ms`);
    await act('skip-tutorial').click();
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 844, height: 390 },
    ]) {
      await p.setViewportSize(viewport);
      await act('menu').click();
      await act('reset').click();
      const box = await act('erase').boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= viewport.height);
      await snap('reset-' + viewport.width);
      await act('close').click();
      await p.locator('#panel').waitFor({ state: 'hidden' });
    }
    await p.evaluate(() => {
      const s = Game.init();
      s.story.node = 'again';
      s.story.firstGame = 'bj';
      s.port = s.regular = 2;
      localStorage.setItem('invitation.pve.1', JSON.stringify(s));
    });
    await p.reload();
    const next = p.locator('[data-vn-next]');
    const length = await p.locator('.vn-text').evaluate((el) => el.textContent.length);
    assert.ok(length > 0 && length < 20);
    assert.equal(await p.locator('.vn-choices button').count(), 0);
    await next.click();
    assert.equal(await p.locator('.vn-count').innerText(), '1 / 3');
    await next.click();
    await waitSave(p);
    assert.equal(await p.locator('.vn-name').innerText(), '你');
    await snap('talk');
    await p.evaluate(() => {
      const s = Game.init();
      s.day = 5;
      s.story.unlocked = true;
      s.story.ended = true;
      s.story.node = 'end';
      localStorage.setItem('invitation.pve.1', JSON.stringify(s));
    });
    await p.reload();
    for (const hall of ['天幕', '港湾']) {
      await act('hall').click();
      await act('go:' + hall).click();
      await waitSave(p);
      assert.equal(await p.locator('body').getAttribute('data-hall'), hall);
      assert.ok(await p.locator('.hall-passage').count());
      await p.locator('.hall-passage').waitFor({ state: 'detached' });
    }
    assert.deepEqual(errors, []);
    console.log(
      'Normal motion, narrow confirmations, dialogue and two hall transitions OK:',
      ms,
      'ms',
    );
  } finally {
    await b.close();
  }
})();
