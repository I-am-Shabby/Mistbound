'use strict';
// 从仓库根目录运行：node apps/invitation/qa/save-safety.cjs
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const main = 'invitation.pve.1';
const checkpoint = main + '.checkpoint';
const pending = main + '.pending';
const bookmark = (id) => 'invitation.bookmark.1.' + id;
const previous = bookmark('previous');
const keys = [main, checkpoint, pending, main + '.meta', previous, ...[1, 2, 3].map(bookmark)];

// 仅提供源码入口及运行时资源，不提供仓库目录、存档或任意文件下载。
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
};
const resource =
  /^\/(?:index\.html|src\/(?:ui\/|art\/)?[\w-]+\.js|styles\/[\w-]+\.css|assets\/scenes\/[\w-]+\.svg)$/;
const server = createServer(async (req, res) => {
  const file = req.url;
  if (!resource.test(file)) return res.writeHead(404).end();
  try {
    const bytes = await readFile(path.join(__dirname, '..', file));
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] + '; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
let browser, testOrigin;
before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  testOrigin = `http://localhost:${server.address().port}`;
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => {
  try {
    await browser?.close();
  } finally {
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  }
});

async function tab(context) {
  const page = await context.newPage();
  await page.goto(testOrigin + '/index.html');
  assert.equal(new URL(page.url()).origin, testOrigin);
  await page.locator('.r-head [data-r="menu"]').waitFor();
  return page;
}
async function run(page, ...ids) {
  for (const id of ids) await page.locator(`[data-r="${id}"]:visible`).click();
}
const snapshot = (page) =>
  page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])), keys);
const nextNight = (s) => ({ ...s, day: s.day + 1, energy: 6 });

function checkState(actual, expected, revision) {
  const { saveRevision, ...progress } = actual;
  const baseline = { ...expected };
  delete baseline.saveRevision;
  assert.deepEqual(progress, baseline, '进度内容不符');
  assert.ok(Number.isSafeInteger(saveRevision) && saveRevision > 0, '缺少有效修订号');
  assert.equal(saveRevision, revision, '修订号不符');
}
async function atNight(page, state) {
  const head = page.locator('.r-head');
  await head.getByText(`第 ${state.day} 晚`, { exact: true }).waitFor();
  assert.equal(await head.locator('[data-r="wallet"]').innerText(), `◉ ${state.chips} 枚`);
  assert.ok((await head.innerText()).includes(`${state.energy}/6`));
}
async function stable(page, state, revision = state.saveRevision) {
  await atNight(page, state);
  const data = await snapshot(page);
  checkState(JSON.parse(data[main]), state, revision);
  checkState(JSON.parse(data[checkpoint]), state, revision);
  assert.equal(data[pending], null, '仍有未完成事务');
  return data;
}

async function fixture(t) {
  const context = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  context.setDefaultTimeout(5000);
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin === testOrigin || url.protocol === 'data:') return route.continue();
    errors.push(`非同源请求：${url.origin}`);
    return route.abort();
  });
  const page = await tab(context);
  // 只在本例新建的上下文生成两界档。晚数、筹码和体力都不同，避免仅凭标题误判。
  const initial = JSON.parse((await snapshot(page))[main]);
  const { early, late } = await page.evaluate(() => {
    const make = (day, chips, energy) => {
      const s = window.Realms.init();
      Object.assign(s, { day, chips, energy });
      Object.assign(s.realm, { scene: '', learned: true });
      window.Wallet.sync(s, '回归样本');
      return s;
    };
    const early = make(2, 45, 5);
    const late = make(8, 85, 3);
    if (!window.Bookmarks.write('1', early) || !window.Bookmarks.write('previous', make(4, 65, 4)))
      throw Error('无法建立书签和离席样本');
    window.Save.commit(localStorage, window.Save.key, late, '回归样本');
    return JSON.parse(JSON.stringify({ early, late }));
  });
  await page.reload();
  await stable(page, late, initial.saveRevision + 1);
  return { page, early, late };
}

// 只拒绝指定页面、指定 localStorage 键，刷新或销毁上下文即解除。必须证明故障被命中。
async function failWrites(page, key) {
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    window.failedWrites = 0;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) {
        window.failedWrites++;
        throw new DOMException('QA: ' + key, 'QuotaExceededError');
      }
      return original.call(this, name, value);
    };
  }, key);
  return async () =>
    assert.ok(await page.evaluate(() => window.failedWrites), `未命中写失败：${key}`);
}
const alertBox = (page) => page.locator('dialog#save-alert[open]');
const button = (page, name) => alertBox(page).getByRole('button', { name, exact: true });
const readLatest = (page) => button(page, '读取最新进度');
const saveAs = (page) => button(page, '另存为书签');
const writeError = /无法保存|保存失败|没能保存|未能保存|存储空间/;
async function failed(page, hit) {
  await alertBox(page).filter({ hasText: writeError }).waitFor();
  await hit();
}

test('01 · 读早档后刷新，再从上一次离席交换回晚档', async (t) => {
  const { page, early, late } = await fixture(t);
  const before = await snapshot(page);
  await run(page, 'menu', 'load', 'read:1', 'reset:1');
  const revision = late.saveRevision + 1;
  const loaded = await stable(page, early, revision);
  checkState(JSON.parse(loaded[previous]).state, late, late.saveRevision);
  await page.reload();
  await stable(page, early, revision);
  await run(page, 'menu', 'load', 'read:previous', 'reset:previous');
  const data = await stable(page, late, revision + 1);
  checkState(JSON.parse(data[previous]).state, early, revision);
  assert.equal(data[bookmark(1)], before[bookmark(1)]);
});

test('01 · 自动档损坏且没有 pending，使用有效检查点恢复，不以新档覆盖', async (t) => {
  const { page, late } = await fixture(t);
  const before = await snapshot(page);
  checkState(JSON.parse(before[checkpoint]), late, late.saveRevision);
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), main);
  await page.reload();
  await stable(page, late, late.saveRevision + 1);
  await page.reload();
  const data = await stable(page, late, late.saveRevision + 1);
  assert.equal(data[previous], before[previous]);
  assert.equal(data[bookmark(1)], before[bookmark(1)]);
});

test('01 · 中断且检查点损坏，保留可读的主档', async (t) => {
  const { page, late } = await fixture(t);
  await page.evaluate(
    ({ checkpoint, pending }) => {
      localStorage.setItem(checkpoint, '{broken');
      localStorage.setItem(pending, JSON.stringify({ reason: '中断', at: Date.now() }));
    },
    { checkpoint, pending },
  );
  await page.reload();
  await stable(page, late, late.saveRevision + 1);
});

for (const key of [pending, main, checkpoint, main + '.meta']) {
  test(`01 · 结束一天写入 ${key} 失败，撤销整次操作，刷新后能重试`, async (t) => {
    const { page, late } = await fixture(t);
    const before = await snapshot(page);
    const hit = await failWrites(page, key);
    await run(page, 'tomorrow', 'sleep');
    await failed(page, hit);
    await atNight(page, late);
    assert.deepEqual(await snapshot(page), before);
    await resume(page, late, before);
    await run(page, 'tomorrow', 'sleep');
    await stable(page, nextNight(late), late.saveRevision + 1);
    await page.reload();
    await stable(page, nextNight(late), late.saveRevision + 1);
  });
}

for (const [label, key, actions] of [
  ['读书签时离席备份失败', previous, ['load', 'read:1', 'reset:1']],
  ['新游戏时离席备份失败', previous, ['new', 'reset:']],
  ['读取上一次离席时主档写失败', main, ['load', 'read:previous', 'reset:previous']],
]) {
  test(`01 · ${label}，不交换或覆盖任何进度`, async (t) => {
    const { page, late } = await fixture(t);
    const before = await snapshot(page);
    const hit = await failWrites(page, key);
    await run(page, 'menu', ...actions);
    await failed(page, hit);
    await atNight(page, late);
    assert.deepEqual(await snapshot(page), before);
    await resume(page, late, before);
  });
}

async function conflict(t, full = false) {
  const { page: stale, late } = await fixture(t);
  const writer = await tab(stale.context());
  await stable(writer, late);
  await run(stale, 'tomorrow');
  if (full) {
    for (const id of [2, 3]) {
      await run(writer, 'menu', 'save', `write:${id}`);
      await writer.waitForFunction((key) => localStorage.getItem(key) !== null, bookmark(id));
    }
  }
  await run(writer, 'tomorrow', 'sleep');
  const latest = { ...nextNight(late), saveRevision: late.saveRevision + 1 };
  const before = await stable(writer, latest);
  // storage 事件应主动弹出独立对话框，不点击被遮挡的旧确认框，也不再打开菜单。
  await readLatest(stale).waitFor();
  await atNight(stale, late);
  assert.deepEqual(await snapshot(stale), before, '两标签未共享同源存储');
  return { stale, writer, before, latest, late };
}

async function resume(stale, latest, expected) {
  await readLatest(stale).click();
  await alertBox(stale).waitFor({ state: 'hidden' });
  assert.deepEqual(await stable(stale, latest), expected, '读取最新不应产生新写入');
}

test('02 · 另存旧页到首个空书签，再读取最新进度并继续游戏', async (t) => {
  const { stale, writer, before, latest, late } = await conflict(t);
  assert.equal(before[bookmark(2)], null);
  assert.equal(before[bookmark(3)], null);
  await saveAs(stale).click();
  await alertBox(stale)
    .getByRole('status')
    .filter({ hasText: /已存到书签\s*2/ })
    .waitFor();
  const saved = await snapshot(writer);
  assert.deepEqual(saved, { ...before, [bookmark(2)]: saved[bookmark(2)] });
  const slot = await writer.evaluate(() => window.Bookmarks.read('2'));
  assert.ok(slot, '另存的书签应可读取');
  checkState(slot.state, late, late.saveRevision);
  await resume(stale, latest, saved);
  await run(stale, 'tomorrow', 'sleep');
  await stable(stale, nextNight(latest), latest.saveRevision + 1);
  await stale.reload();
  await stable(stale, nextNight(latest), latest.saveRevision + 1);
  assert.equal((await snapshot(writer))[bookmark(2)], saved[bookmark(2)]);
});

test('02 · 三槽已满时提示无空位，所有书签和自动档不变', async (t) => {
  const { stale, writer, before } = await conflict(t, true);
  for (const id of [1, 2, 3]) assert.ok(before[bookmark(id)]);
  await saveAs(stale).click();
  await alertBox(stale)
    .getByRole('status')
    .filter({ hasText: /已满|没有空|无空位/ })
    .waitFor();
  assert.deepEqual(await snapshot(writer), before);
});

test('02 · 另存写失败不覆盖其他槽，仍可直接读取最新进度', async (t) => {
  const { stale, writer, before, latest } = await conflict(t);
  const hit = await failWrites(stale, bookmark(2));
  await saveAs(stale).click();
  await failed(stale, hit);
  assert.deepEqual(await snapshot(writer), before);
  await resume(stale, latest, before);
});

test('02 · 两页并发确认结束一天，只提交一次，另一页提示冲突', async (t) => {
  const { page: a, late } = await fixture(t);
  const b = await tab(a.context());
  const before = await stable(b, late);
  await Promise.all([run(a, 'tomorrow'), run(b, 'tomorrow')]);
  // 用同源 Web Lock 作闸门，确保两次真实点击都已发出，才允许任一事务提交。
  await a.evaluate(async (key) => {
    const locked = Promise.withResolvers();
    const gate = Promise.withResolvers();
    window.releaseSaveLock = gate.resolve;
    navigator.locks
      .request(key, { signal: AbortSignal.timeout(5000) }, () => {
        locked.resolve();
        return gate.promise;
      })
      .catch(locked.reject);
    await locked.promise;
  }, main);
  try {
    await Promise.all([run(a, 'sleep'), run(b, 'sleep')]);
  } finally {
    await a.evaluate(() => window.releaseSaveLock());
  }
  const loser = await Promise.race(
    [a, b].map(async (p) => {
      await readLatest(p).waitFor();
      return p;
    }),
  );
  const winner = loser === a ? b : a;
  const latest = { ...nextNight(late), saveRevision: late.saveRevision + 1 };
  const saved = await stable(winner, latest);
  assert.equal(await alertBox(winner).count(), 0);
  await atNight(loser, late);
  for (const key of [previous, bookmark(1), bookmark(2), bookmark(3)]) {
    assert.equal(saved[key], before[key]);
  }
  await resume(loser, latest, saved);
});

test('01 · 所有进度都受损时，只有再次确认才能重开，原书签和离席记录仍保留', async (t) => {
  const { page } = await fixture(t);
  await page.evaluate(
    (keys) => {
      for (const key of keys) localStorage.setItem(key, '{broken');
    },
    [main, checkpoint, previous, bookmark(1)],
  );
  const before = await snapshot(page);
  await page.reload();
  await button(page, '新游戏').click();
  await button(page, '确认重新开始').waitFor();
  assert.deepEqual(await snapshot(page), before);
  await button(page, '确认重新开始').click();
  await page.locator('#r-line').waitFor();
  const after = await snapshot(page);
  assert.equal(JSON.parse(after[main]).day, 1);
  assert.equal(after[main], after[checkpoint]);
  assert.equal(after[previous], before[previous]);
  assert.equal(after[bookmark(1)], before[bookmark(1)]);
});

test('03 · 两界主档缺失成长等级时找回检查点，坏书签不能读取或当成空槽', async (t) => {
  const { page, late } = await fixture(t);
  await page.evaluate(
    ([main, key]) => {
      const s = JSON.parse(localStorage.getItem(main));
      delete s.realm.level;
      localStorage.setItem(main, JSON.stringify(s));
      localStorage.setItem(key, JSON.stringify({ version: 1, at: Date.now(), state: s }));
    },
    [main, bookmark(2)],
  );
  await page.reload();
  await stable(page, late, late.saveRevision + 1);
  assert.match(await page.locator('#toast').textContent(), /检查点/);
  await run(page, 'menu', 'load');
  const load = page.locator('[data-r="read:2"]');
  await load.waitFor();
  assert.equal(await load.isDisabled(), true);
  await run(page, 'close', 'menu', 'save');
  await page.locator('[data-r="overwrite:2"]').waitFor();
  assert.equal(await page.locator('[data-r="write:2"]').count(), 0);
});

test('07 · 德州加注后对手弃牌，手机账单及旧版自动档读回的五项金额一致', async (t) => {
  const { page } = await fixture(t);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key));
    if (!window.Realms.start(s, 2)) throw Error('无法入座');
    s.match.hand = window.Cards.start({ game: 'tx', npc: s.match.npc, seed: 2 });
    window.Save.commit(localStorage, key, s, '德州测试');
  }, main);
  await page.reload();
  await run(page, 'act:bet4');
  async function checkReceipt() {
    const bill = page.locator('.r-receipt');
    await bill.waitFor();
    assert.equal(
      (await bill.innerText()).replace(/\s/g, ''),
      '累计投入5未跟注退款4匹配底池返还2实际发回6净收益+1',
    );
    assert.ok(await bill.evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.equal(await page.locator('.r-head [data-r="wallet"]').innerText(), '◉ 86 枚');
  }
  await checkReceipt();
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key));
    delete s.match.hand.txRefund;
    s.match.receipt = { paid: true, invested: 1, refund: 4, returned: 2, net: 1, outcome: 'win' };
    localStorage.setItem(key, JSON.stringify(s));
  }, main);
  await page.reload();
  await checkReceipt();
  await run(page, 'leave');
  await page.locator('.r-receipt').waitFor({ state: 'detached' });
  const state = JSON.parse((await snapshot(page))[main]);
  assert.equal(state.chips, 86);
  assert.equal(state.realm.total.hands, 1);
});

for (const receiveEvent of [true, false]) {
  test('02 · 旧菜单里的空槽被另存占用，必须重新确认，storage=' + receiveEvent, async (t) => {
    const { stale, writer, late, latest } = await conflict(t);
    if (!receiveEvent) {
      await writer.addInitScript(() => {
        window.addEventListener('storage', (event) => event.stopImmediatePropagation(), true);
      });
      await writer.reload();
      await stable(writer, latest);
    }
    await run(writer, 'menu', 'save');
    await writer.locator('[data-r="write:2"]').waitFor();
    await saveAs(stale).click();
    await stale.waitForFunction((k) => localStorage.getItem(k) !== null, bookmark(2));
    if (!receiveEvent) await run(writer, 'write:2');
    await writer.locator('#r-sheet [role="status"]').filter({ hasText: '更新了书签' }).waitFor();
    await writer.locator('[data-r="overwrite:2"]').waitFor();
    const saved = await stable(writer, latest);
    checkState(JSON.parse(saved[bookmark(2)]).state, late, late.saveRevision);
    await run(writer, 'overwrite:2');
    assert.deepEqual(await snapshot(writer), saved);
    await run(writer, 'write:2');
    await writer.waitForFunction(
      (k) => JSON.parse(localStorage.getItem(k)).state.day === 9,
      bookmark(2),
    );
    checkState(
      JSON.parse((await snapshot(writer))[bookmark(2)]).state,
      latest,
      latest.saveRevision,
    );
  });
}

for (const mode of ['save', 'load']) {
  test('02 · ' + mode + ' 确认期间目标书签变化，未收到事件也不能执行旧确认', async (t) => {
    const { page, late } = await fixture(t);
    await run(page, 'menu', mode, mode === 'save' ? 'overwrite:1' : 'read:1');
    const action = mode === 'save' ? 'write:1' : 'reset:1';
    await page.locator('[data-r="' + action + '"]').waitFor();
    // 当前页模拟另一次落盘，浏览器不会向本页分发 storage。
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k));
      s.day = 9;
      if (!window.Bookmarks.write('1', s)) throw Error('无法修改书签');
    }, main);
    const before = await snapshot(page);
    await run(page, action);
    await page.locator('#r-sheet [role="status"]').filter({ hasText: '更新了书签' }).waitFor();
    assert.deepEqual(await stable(page, late), before);
    assert.equal(await page.locator('[data-r="' + action + '"]').count(), 0);
  });
}

test('02 · 禁用 Web Locks 的两个页面同时确认结束一天，只有一份事务落盘', async (t) => {
  const { page: a, late } = await fixture(t);
  await a
    .context()
    .addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await a.reload();
  const b = await tab(a.context());
  await stable(a, late);
  for (const p of [a, b]) assert.equal(await p.evaluate(() => !!navigator.locks), false);
  await Promise.all([run(a, 'tomorrow'), run(b, 'tomorrow')]);
  await Promise.all([a, b].map((p) => p.locator('[data-r="sleep"]').waitFor()));
  await Promise.all([a, b].map((p) => p.locator('[data-r="sleep"]').evaluate((el) => el.click())));
  const loser = await Promise.race(
    [a, b].map(async (p) => {
      await readLatest(p).waitFor();
      return p;
    }),
  );
  await stable(loser === a ? b : a, nextNight(late), late.saveRevision + 1);
  await atNight(loser, late);
});
