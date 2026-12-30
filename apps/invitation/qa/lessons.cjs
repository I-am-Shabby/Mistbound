// 只在独立离线上下文中放置可请教的牌局，不读取玩家的存档。
const waitSave = require('./wait-save.cjs');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [width, height] of [
      [1280, 720],
      [360, 740],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width, height },
        reducedMotion: width > 400 ? 'reduce' : 'no-preference',
      });
      const p = await ctx.newPage(),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('request', (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      p.setDefaultTimeout(6500);
      const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
      const loc = (id) => p.locator(`[data-r="${id}"]`);
      const run = async (...ids) => {
        for (const id of ids) {
          const root = (await p.locator('dialog[open]').count()) ? p.locator('dialog[open]') : p;
          await root.locator(`[data-r="${id}"]:visible`).click();
          await waitSave(p);
          const overflowing = await p.evaluate(() =>
            [...document.querySelectorAll('dialog[open],dialog[open] .r-pages')].some(
              (el) => el.scrollWidth > el.clientWidth + 2,
            ),
          );
          assert.ok(!overflowing, `${width} ${id} 对话溢出`);
          assert.deepEqual(errors, []);
        }
      };
      await p.goto(pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href);
      await waitSave(p);
      await p.evaluate(() => {
        const { Realms, RealmCast, Save } = window;
        const s = Realms.init();
        s.port = s.regular = 3;
        Object.assign(s.realm.total, { hands: 3, bj: 3 });
        Object.assign(s.realm, {
          scene: '',
          learned: true,
          fog: 3,
          seen: [...RealmCast.specials],
          apprentice: {
            雾手: { level: 0, marks: 2, fails: 0 },
            金喉: { marks: 1, level: 1, fails: 0 },
          },
        });
        s.realm.level.mask = 3;
        Save.commit(localStorage, Save.key, s);
      });
      await p.reload();
      const ask = () => run('friends', 'ask:雾手', 'answer:listen');
      const retry = () => run('answer:back', 'tomorrow', 'sleep');
      await ask();
      await run('answer:0');
      assert.equal((await state()).realm.lesson.step, 'wrong');
      assert.equal(await loc('answer:roll').count(), 0);
      await retry();
      await ask();
      await run('answer:2', 'answer:note');
      await p.reload();
      assert.equal((await state()).realm.apprentice.雾手.marks, 1);
      assert.equal(await loc('answer:note').count(), 0);
      await p.evaluate(() => {
        Math.random = () => 0;
      });
      await run('answer:roll');
      assert.equal((await state()).realm.lesson.result.success, false);
      await retry();
      await ask();
      await run('answer:2');
      await p.evaluate(() => {
        Math.random = () => 0.99;
      });
      await run('answer:roll');
      const result = (await state()).realm.lesson.result;
      assert.ok(result.success);
      await p.reload();
      assert.deepEqual((await state()).realm.lesson.result, result);
      await run(
        'answer:kit',
        'arts:bj',
        'equip:twin',
        'equip:twin',
        'growth',
        'vows',
        'reserve:share',
        'reserve:',
        'reserve:share',
        'close',
        'friends',
        'rematch:雾手',
      );
      assert.match(await p.locator('dialog[open]').innerText(), /同舟契/);
      await p.evaluate(() => {
        const { Cards } = window;
        for (let seed = 1; seed < 300; seed++) {
          const h = Cards.start({
            game: 'bj',
            npc: '雾手',
            seed,
            realmTable: true,
            variant: 'hidden',
            art: { items: [{ id: 'twin', lv: 1 }], mask: 3 },
          });
          Cards.act(h, 'art_twin');
          if (h.art.choice) {
            Math.random = () => seed / 2 ** 32;
            return;
          }
        }
        throw Error('no playable seed');
      });
      await run('invite:雾手:0', 'cast', 'act:art_twin');
      assert.equal((await state()).match.hand.art.choice, 'twin');
      await p.reload();
      assert.equal(await p.locator('.r-back').count(), 1);
      await run('act:take0');
      for (let i = 0; i < 10 && !(await state()).match.settled; i++) {
        const a = await p
          .locator('[data-r^="act:"]')
          .evaluateAll((es) => es.map((e) => e.dataset.r));
        const id = ['act:stand', 'act:watch1', 'act:object', 'act:pass'].find((x) => a.includes(x));
        assert.ok(id, a.join());
        await run(id);
      }
      const settled = await state();
      assert.ok(settled.match.settled);
      assert.equal(settled.realm.vowDay, settled.day);
      assert.equal(settled.energy, 4);
      await p.reload();
      assert.equal((await state()).chips, settled.chips);
      await run('leave', 'growth', 'vows');
      assert.equal(await loc('reserve:share').count(), 0);
      assert.deepEqual(errors, []);
      console.log(width, '错答、失败、次夜、成功、重载、装备、改签、出招和结算通过');
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
