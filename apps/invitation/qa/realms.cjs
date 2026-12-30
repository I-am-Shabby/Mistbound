const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const url = pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'reduce',
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url());
    });
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
    const click = async (locator) => {
      await locator.click();
      await p.evaluate(() => window.Save.exclusive?.(() => {}));
    };
    const choose = (id) => click(p.locator(`[data-r="${id}"]`));
    const run = async (...ids) => {
      for (const id of ids) await choose(id);
    };
    // 只有这个独立上下文里的固定牌序参与演练。
    await p.addInitScript(() => {
      Math.random = () => 5 / 2 ** 32;
    });
    await p.goto(url);
    await p.waitForSelector('#r-line');
    assert.equal((await state()).realm.scene, 'intro');
    await run('next', 'skip', 'act:hit');
    assert.equal(await p.locator('.r-back').count(), 1);
    await p.reload();
    assert.match(await p.locator('.r-cloth').innerText(), /20 点/);
    await run('act:stand', 'leave', 'skip');
    assert.equal(await p.locator('.r-seat').count(), 3);
    assert.doesNotMatch(await p.locator('#app').innerText(), /地狱|雾手|白鸦/);
    const checkArt = async (theme, count) => {
      assert.equal(await p.locator('.rt-art.rt-' + theme).count(), count);
      const images = p.locator('#app img.r-face');
      assert.equal(await images.count(), count);
      await images.evaluateAll((els) => Promise.all(els.map((el) => el.decode())));
      assert.ok(
        await images.evaluateAll((els) =>
          els.every((el) => el.naturalWidth > 0 && el.getBoundingClientRect().width > 0),
        ),
      );
    };
    assert.equal((await state()).energy, 6);
    await checkArt('sky', 3);
    const fit = async (width, height) => {
      await p.setViewportSize({ width, height });
      assert.deepEqual(
        await p.locator('.r-seat').evaluateAll((seats) =>
          seats.map((b) => {
            const box = b.querySelector('.r-caption').getBoundingClientRect(),
              mid = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return box.left >= 0 && box.right <= innerWidth && b.contains(mid);
          }),
        ),
        [true, true, true],
        `点桌 ${width}×${height}`,
      );
    };
    await fit(390, 844);
    await run(
      'seat:0',
      'start:0:5',
      'act:stand',
      'leave',
      'skip',
      'act:hit',
      'act:redraw',
      'act:stand',
      'leave',
    );
    assert.equal((await state()).realm.bag.redraw, 1);
    await checkArt('sky', 3);
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1024, 768],
      [1280, 720],
    ])
      await fit(w, h);
    await fit(390, 844);
    await run('seat:0', 'start:0:5');
    assert.equal(await p.locator('.r-back').count(), 1);
    assert.match(await p.locator('.r-hint').innerText(), /红色的 6/);
    await checkArt('sky', 1);
    const before = await state();
    await run('act:hit', 'menu', 'save', 'write:1');
    await p.reload();
    await run('act:keep', 'act:stand');
    assert.equal((await state()).chips, before.chips - 5);
    await p.locator('.r-controls summary').click();
    assert.match(await p.locator('details').innerText(), /故意/);
    await run('leave', 'skip', 'friends', 'friend:空椅', 'talk:空椅:0');
    await p.waitForSelector('#r-dice canvas');
    const reply = await state();
    await p.reload();
    assert.deepEqual((await state()).realm.reply, reply.realm.reply);
    await run(
      'ack',
      'growth',
      'buy:insight',
      'buy:insight',
      'close',
      'jobs',
      'claim:special01',
      'close',
      'wallet',
    );
    await click(p.locator('[data-wallet="deposit:5"]'));
    assert.equal((await state()).reserve, 5);
    await run('close', 'tomorrow', 'sleep');
    assert.equal((await state()).energy, 6);
    await run('menu', 'new', 'reset:', 'menu', 'load', 'read:1', 'reset:1');
    assert.equal((await state()).match.kind, 'first');
    await run('act:redraw', 'act:stand', 'leave', 'skip');
    assert.equal((await state()).chips, before.chips - 5);
    // 在隔离上下文构造已经完成天堂累计的回归档，不读取磁盘或真实玩家资料。
    const seed = async (mode) => {
      await p.evaluate((mode) => {
        const { Realms, Save } = window;
        const s = Realms.init(),
          r = s.realm;
        r.learned = true;
        r.scene = '';
        s.day = 4;
        s.regular = 36;
        s.port = 36;
        r.fog = 3;
        r.level.insight = 2;
        r.total = { hands: 36, bj: 18, bac: 9, tx: 9, wins: 20 };
        if (mode === 'broke') s.chips = 0;
        Save.commit(localStorage, Save.key, s);
      }, mode);
      await p.reload();
    };
    await seed('broke');
    await run('wallet', 'recover', 'close');
    assert.equal((await state()).chips, 5);
    await seed('story');
    await run('jobs');
    assert.ok(await p.locator('[data-r="claim:story01"]').isDisabled());
    await run('inquiry', 'trace:story01:0');
    assert.match(await p.locator('#r-rethink').innerText(), /无名指/);
    await run('trace:story01:1', 'claim:story01', 'skip', 'descent', 'skip', 'skip');
    assert.ok((await state()).story.unlocked);
    await checkArt('ash', 3);
    await run('jobs');
    assert.ok(await p.locator('[data-r="claim:story02"]').isDisabled());
    await run('close', 'switch', 'switch');
    const finish = async () => {
      for (let i = 0; i < 28; i++) {
        const ids = await p
          .locator('.r-controls [data-r]')
          .evaluateAll((bs) => bs.map((b) => b.dataset.r));
        if (ids.includes('leave') && ids.includes('inquiry')) {
          const paid = await state();
          assert.ok(paid.match.settled);
          await p.reload();
          await choose('inquiry');
          const v = await p.evaluate(() =>
            window.Cards.view(JSON.parse(localStorage.getItem('invitation.pve.1')).match.hand),
          );
          const value = (c) => (c[0] === 'A' ? 1 : Math.min(10, parseInt(c) || 10));
          const sum = (cards) => value(cards[0]) + value(cards[1]);
          const game = paid.match.game;
          if (game === 'bj') {
            assert.equal(await p.locator('.r-evidence .r-card').count(), 2);
            const n = sum(v.top),
              total = n + (n <= 11 && v.top.slice(0, 2).some((c) => c[0] === 'A') ? 10 : 0);
            await click(p.getByRole('button', { name: total + ' 点', exact: true }));
          } else if (game === 'bac') {
            assert.equal(await p.locator('.r-evidence .r-card').count(), 4);
            await choose(
              'trace:story03:' +
                (Number(sum(v.top) % 10 <= 5) + 2 * Number(sum(v.bottom) % 10 <= 5)),
            );
          } else {
            await p.locator('#r-sheet summary').click();
            const opened = await p.locator('#r-sheet details').innerText();
            await choose('trace:story04:' + (opened.includes('开注') ? 1 : 2));
          }
          const now = await state();
          assert.deepEqual(
            [now.energy, now.chips, now.regular],
            [paid.energy, paid.chips, paid.regular],
          );
          continue;
        }
        if (ids.includes('leave')) {
          await choose('leave');
          return;
        }
        await choose(
          [
            'act:stand',
            'act:pass',
            'act:pick0',
            'act:deal',
            'act:check',
            'act:call',
            'act:skip',
          ].find((id) => ids.includes(id)) || ids[0],
        );
      }
      throw Error('牌局未能结束');
    };
    for (const [i, id] of [
      [0, 'story02'],
      [1, 'story03'],
      [2, 'story04'],
      [0, 'story05'],
    ]) {
      if ((await state()).energy < 3) await run('tomorrow', 'sleep');
      await run('seat:' + i, 'start:' + i + ':5');
      assert.ok((await state()).match.hand.hell);
      await checkArt('ash', 1);
      if (id === 'story03') {
        await run('inquiry', 'trace:story03:0');
        await p.reload();
        assert.ok((await state()).realm.claimed['listen:庄']);
      }
      if (id === 'story05') await run('inquiry', 'trace:story05:2');
      await finish();
      await run('jobs', 'claim:' + id);
      if (id !== 'story05') await run('close');
    }
    await run('skip');
    // 实际走完五张委托后分别损坏真相和生日牌，必须从检查点恢复并能坐到终局桌。
    for (const field of ['truth', 'relic']) {
      const before = await state();
      assert.ok(before.realm[field] && before.realm.claimed.story05);
      await p.evaluate((field) => {
        const key = window.Save.key;
        const damaged = JSON.parse(localStorage.getItem(key));
        delete damaged.realm[field];
        localStorage.setItem(key, JSON.stringify(damaged));
      }, field);
      await p.reload();
      await p.locator('[data-r="seat:3"]').waitFor();
      assert.match(await p.locator('#toast').textContent(), /检查点/);
      assert.deepEqual(await state(), { ...before, saveRevision: before.saveRevision + 1 });
    }
    if ((await state()).energy < 2) await run('tomorrow', 'sleep');
    await run('seat:3', 'start:3:5', 'inquiry', 'trace:final:1');
    await finish();
    await run('next');
    assert.match(await p.locator('#r-line').innerText(), /摊开掌心/);
    await run('skip', 'end:refuse', 'skip');
    await p.reload();
    assert.equal((await state()).realm.ending, 'refuse');
    await fit(390, 844);
    await ctx.close();
    const live = await browser.newPage({ viewport: { width: 960, height: 640 } });
    live.on('pageerror', (e) => errors.push(e.message));
    await live.goto(url);
    const begin = Date.now();
    await live.waitForSelector('.realm-film__skip');
    await live.waitForSelector('#r-line', { timeout: 24000 });
    const elapsed = Date.now() - begin;
    assert.ok(elapsed >= 15000 && elapsed < 21000, `开场时长 ${elapsed}`);
    assert.equal(await live.locator('.realm-film--still').count(), 1);
    await live.locator('[data-r="next"]').click();
    await live.waitForTimeout(100);
    assert.ok((await live.locator('#r-line').innerText()).length > 0);
    await live.reload();
    assert.equal(await live.locator('.realm-film__skip').count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      `两界版：序章 ${elapsed}ms，教学、换牌、雾手、骰子、书签、回本、追查、终局、手机选桌通过。`,
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
