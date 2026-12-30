const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const err = [];
  p.on('pageerror', (e) => {
    console.error(e);
    err.push(e);
  });
  p.setDefaultTimeout(10000);
  const act = async (id) => {
    await p.locator(`[data-act="${id}"]`).first().click();
    await waitSave(p);
  };
  const snap = (name) => p.screenshot({ path: path.resolve(__dirname, `shots/new-${name}.png`) });
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
  const noPreview = async () => {
    assert.doesNotMatch(await p.locator('body').innerText(), /天幕|结束营业|\$\{/);
    assert.equal(await p.locator('[data-act="hall"]').count(), 0);
  };
  try {
    await p.goto(
      pathToFileURL(path.resolve(__dirname, process.argv[2] || '../dist/index.html')).href +
        '?classic=1',
    );
    await waitSave(p);
    await snap('teach');
    await act('prologue-hit');
    await act('prologue-stand');
    await act('prologue-done');
    await noPreview();
    await snap('mobile');
    await p.reload();
    await waitSave(p);
    assert.equal(await p.locator('[data-act=skip-tutorial]').count(), 0);
    for (const tab of ['jobs', 'shop', 'journal', 'bonds', 'menu']) {
      await act(tab);
      await noPreview();
      await snap(tab);
      for (const section of await p.locator('#panel .tabs button').all()) {
        await section.click();
        await noPreview();
      }
      await act('close');
    }
    await act('day');
    await noPreview();
    assert.match(await p.locator('#panel').innerText(), /末班船/);
    await act('sleep');
    await snap('ferryBadge');
    await act('jobs');
    await noPreview();
    await snap('ferry');
    await p.locator('[data-econ=ferry]').click();
    await p.locator('[data-econ$=":0:1"]').first().click();
    await p.locator('[data-econ$=":1:0"]').first().click();
    await act('close');
    assert.equal((await state()).econ.ferryDone, true);
    await act('seat:0');
    await snap('entry');
    await act('start');
    await snap('play');
    const saved = await state();
    await act('menu');
    await act('store');
    await act('write:1');
    await snap('slots');
    await act('close');
    for (let i = 0; !(await state()).match.settled && i < 12; i++) {
      await p.locator('.actions button').first().click();
      await waitSave(p);
    }
    await snap('result');
    await act('recap:0');
    await snap('recap');
    await act('back-note');
    await act('advance');
    await act('journal');
    await snap('book');
    await act('close');
    await act('bonds');
    await p.locator('[data-bond="open:邱工"]').click();
    await p.locator('[data-bond="intro:邱工"]').click();
    await snap('reply');
    const r = await p.locator('.bond-response').boundingBox();
    assert(r.y > 0 && r.y + r.height < 844);
    await act('close');
    const progress = await state();
    await act('menu');
    await act('reset');
    await act('erase');
    await act('skip-tutorial');
    assert.equal((await state()).day, 1);
    await act('menu');
    await act('loadbook');
    await act('load:previous');
    await act('read-slot');
    assert.deepEqual((await state()).history, progress.history);
    await act('menu');
    await act('loadbook');
    await act('load:1');
    await act('read-slot');
    await p.reload();
    await waitSave(p);
    const resumed = await state();
    assert.deepEqual(resumed.match, saved.match);
    assert.equal(resumed.chips, saved.chips);
    assert.equal(resumed.energy, saved.energy);
    assert.equal(resumed.castSeed, saved.castSeed);
    await p.setViewportSize({ width: 1400, height: 850 });
    await snap('desktop');
    await act('rules');
    await act('rule:tx');
    await snap('rules');
    await act('close');
    assert.deepEqual(err, []);
    console.log(
      'Tutorial · spoilers · ferry · recap · bonds · new game · previous · hand reload: OK',
    );
  } catch (e) {
    await snap('failed');
    console.error(await p.locator('body').innerText());
    throw e;
  } finally {
    await b.close();
  }
})();
