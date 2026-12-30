'use strict';
const waitSave = require('./wait-save.cjs');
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
    page.setDefaultTimeout(10000);
    await page.goto(
      pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href + '?classic=1',
    );
    await waitSave(page);
    const snap = (name) =>
      page.screenshot({ path: path.join(__dirname, 'shots', name + '.png'), fullPage: true });
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('invitation.pve.1')));
    const vn = page.locator('[data-vn]:visible');
    const act = (name) => page.locator(`[data-act="${name}"]:visible`);

    // 每次实际点击后检查画面，包括逐句演出、入座确认、委托工作台和两晚收摊。
    let mentioned = false,
      received = false;
    async function checkScene() {
      if (errors.length) throw errors[0];
      const s = await state();
      assert.equal(s.story.unlocked, received, `第 ${s.day} 天 · ${s.story.node} 交牌状态`);
      if (!received) {
        assert.equal(s.hall, '港湾');
        assert.equal(await act('hall').count(), 0, '未交牌不能换厅');
      }
      if (!mentioned) {
        const text = await page.locator('body').innerText();
        if (s.day < 3) assert.doesNotMatch(text, /天幕|双面座牌/, `第 ${s.day} 天剧透`);
        if (text.includes('天幕')) {
          assert.equal(s.day, 3);
          assert.equal(await vn.getAttribute('data-vn'), 'closing');
          assert.match(await vn.locator('.vn-prop').innerText(), /城里 · 天幕牌厅/);
          mentioned = true;
        }
      }
      return s;
    }
    async function click(name, control = act(name)) {
      await control.click();
      await waitSave(page);
      if (name === 'say:ticket.go') received = true;
      return checkScene();
    }

    // 减少动画时每次点击只换一句。最后一句之前，选项不应存在于 DOM 中。
    async function read(key, action) {
      assert.equal(await vn.getAttribute('data-vn'), key);
      const count = vn.locator('.vn-count');
      const total = Number((await count.innerText()).split('/')[1]);
      assert.ok(total >= 2 && total <= 20, key);
      const options = vn.locator('.vn-choices button[data-act]');
      for (let i = 1; i <= total; i++) {
        assert.equal(await count.innerText(), `${i} / ${total}`, key);
        const speaker = await vn.locator('.vn-name').innerText();
        assert.ok(speaker && (await vn.locator('.vn-text').innerText()).trim(), key);
        const portrait = vn.locator('.vn-actor img');
        if (['你', '旁白'].includes(speaker)) assert.equal(await portrait.count(), 0, key);
        else assert.equal(await portrait.getAttribute('alt'), speaker, key);
        if (i === total) break;
        assert.equal(await options.count(), 0, key);
        await click('next-line', vn.locator('[data-vn-next]'));
      }
      assert.equal(await vn.locator('[data-vn-next]').isVisible(), false, key);
      if (key === 'closing') assert.ok(mentioned, '新班表首次提到天幕');
      if (key === 'ticket') assert.equal((await state()).port, 10);
      return click(action, vn.locator(`.vn-choices [data-act="${action}"]`));
    }
    async function talks(...ids) {
      for (const id of ids) await read(id.split('.')[0], 'say:' + id);
    }

    async function play(kind = 'standard') {
      await click('seat:0');
      if (kind === 'final') await click('game:tx');
      let s = await click('start');
      assert.equal(s.match.kind, kind);
      if (kind === 'first') {
        await page.reload();
        await waitSave(page);
        assert.deepEqual((await checkScene()).match, s.match, '读档不换牌');
      }
      for (let step = 0; s.match; step++) {
        assert.ok(step < 48, `${kind} 牌局未结束`);
        const m = s.match;
        if (m.settled) s = await click('advance');
        else if (!m.hand) {
          assert.equal(kind, 'final');
          s =
            m.results.length === 1
              ? await read('chen-audit', 'audit:verify')
              : await read('chen-show', 'show:陈遇');
        } else {
          const actions = await page
            .locator('.actions button:enabled')
            .evaluateAll((bs) => bs.map((b) => b.dataset.act));
          assert.ok(actions.length, `${kind} 没有可操作按钮`);
          s = await click(
            actions.find((a) => /^act:(stand|check|call|pass|peek0|pick0)$/.test(a)) || actions[0],
          );
        }
      }
    }
    async function sleep(day, note) {
      const s = await click('day');
      assert.equal(s.day, day);
      assert.match(await page.locator('#panel .night-note').innerText(), note);
      const next = await click('sleep');
      assert.equal(next.day, day + 1);
      assert.equal(next.today, 0);
    }

    await checkScene();
    if (await act('skip-intro').isVisible()) await click('skip-intro');
    const fresh = await click('skip-tutorial');
    assert.equal(fresh.prologuePending, false);
    assert.equal(fresh.day, 1);
    assert.equal(fresh.regular, 0);
    await play();
    await play('first');
    await talks('again.go');
    await play();
    await talks('fog.play', 'river.call', 'white.go', 'oldHand.go');
    for (let i = 0; i < 3; i++) await play();
    assert.equal((await state()).port, 6);
    await sleep(1, /邱工.*末班船/s);

    // 根据实际委托流水号作答；首夜只托付，第二天才接单，不改剧情节点。
    const jobs = await click('jobs');
    const econ = (id) => click(id, page.locator(`#panel [data-econ="${id}"]:visible`));
    assert.match(await page.locator('#panel').innerText(), /靠窗桌的末班船/);
    const { active } = (await econ('ferry')).econ;
    assert.equal(active.kind, 'ferry');
    await econ(`do:${active.id}:0:1`);
    const paid = await econ(`do:${active.id}:1:0`);
    assert.equal(paid.econ.ferryDone, true);
    assert.equal(paid.econ.active, null);
    assert.equal(paid.econ.invites, jobs.econ.invites + 1);
    assert.equal(paid.story.node, jobs.story.node);
    await click('close');
    await play();
    await play();
    await sleep(2, /赶上船/);

    await talks(
      'closing.go',
      'bench.go',
      'roster.wait',
      'shifts.ask',
      'confirm.roll',
      'shiftResult.go',
      'boxes.go',
    );
    await play('practice');
    const beforeFan = await state();
    await talks('fan.go', 'fanHand.allow', 'chip.go');
    const afterFan = await state();
    assert.equal(afterFan.story.fanConsent, 'allow');
    assert.equal(afterFan.energy, beforeFan.energy);
    assert.equal(afterFan.history.length, beforeFan.history.length);
    await talks('midbeat.go', 'program.try');
    await play();
    await talks('blank.go');
    await play();
    await talks('ticket.go');
    await click('hall');
    await click('go:天幕');
    await talks(
      'sky.note',
      'demoOne.side',
      'demoTwo.bank',
      'note.go',
      'seat.go',
      'alone.ask',
      'wait.go',
      'phone.call',
      'chipBack.go',
      'eighteen.go',
      'answer.go',
      'witness.go',
      'ready.go',
    );
    await snap('sky');
    await play('final');
    await talks(
      'score.go',
      'nextGuest.go',
      'pact.keep',
      'rematch.window',
      'sign.go',
      'chair.go',
      'window.go',
    );
    const s = await state();
    assert(s.story.ended);
    assert.equal(s.story.finalAudit.choice, 'verify');
    assert.equal(s.story.showPoint, '陈遇');
    assert.equal(s.story.tablePact.id, 'verify');
    assert.equal(s.day, 3);
    assert.equal(s.energy, 2);
    assert.equal(s.regular, 10);
    assert.equal(s.history.length, 15);
    await snap('end');
    await click('jobs');
    await snap('rewards');
    assert.deepEqual(errors, []);
    console.log('PASS', s.story.items, s.story.score, s.energy, s.chips, s.day);
  } finally {
    await browser.close();
  }
})();
