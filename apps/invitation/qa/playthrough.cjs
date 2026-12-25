const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href);
    page.setDefaultTimeout(10000);
    const snap = async (name) =>
      page.screenshot({ path: path.join(__dirname, 'shots', name + '.png'), fullPage: true });
    const click = async (name) => page.locator(`[data-act="${name}"]`).first().click();
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
    let i = 0;
    while (i++ < 180) {
      const s = await state();
      if (errors.length) throw errors[0];
      if (s.story.ended) break;
      const ev = await page.evaluate(() =>
        Story.next(JSON.parse(localStorage.getItem('invitation.pve.1'))),
      );
      if (s.match) {
        if (s.match.settled) {
          await click('advance');
          continue;
        }
        if (!s.match.hand) {
          await click(s.match.results.length === 1 ? 'audit:verify' : 'show:陈遇');
          continue;
        }
        if (s.history.length === 1 && s.match.hand.log.length === 1) {
          await page.reload();
          assert.deepEqual((await state()).match, s.match);
        }
        const a = await page
          .locator('.actions button')
          .evaluateAll((bs) => bs.map((b) => b.dataset.act));
        await click(a.find((x) => /^act:(stand|check|pick:0|call)$/.test(x)) || a[0]);
        continue;
      }
      if (ev?.type === 'talk') {
        await click('say:' + ev.choices[0].id);
        continue;
      }
      if (s.story.unlocked && s.hall === '港湾') {
        await click('hall');
        await click('go:天幕');
        continue;
      }
      if (s.port === 6 && s.day === 1) {
        await click('day');
        await click('sleep');
        continue;
      }
      if (s.hall === '天幕') {
        await snap('sky');
      }
      await click('seat:0');
      if (ev?.kind === 'final') await click('game:tx');
      await click('start');
    }
    let s = await state();
    assert(s.story.ended);
    assert.equal(s.story.finalAudit.choice, 'verify');
    assert.equal(s.story.tablePact.id, 'verify');
    assert.equal(s.day, 2);
    assert.equal(s.energy, 2);
    assert.equal(s.regular, 10);
    assert.equal(s.history.length, 15);
    console.log('PASS', s.story.items, s.story.score, s.energy, s.chips, s.day);
    await snap('end');
    await click('jobs');
    await snap('rewards');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
